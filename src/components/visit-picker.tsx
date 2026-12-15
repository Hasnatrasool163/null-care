"use client";
import { WaitButton } from "./waitlist";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent } from "./ui/dialog";
import {
  PickerSkeleton,
  Retry,
  longDate,
  useClinic,
  useVisits,
} from "./clinic";
import { getSlots } from "@/lib/clinic-api";
import type {
  Appointment,
  ProposeRequest,
  SlotOption,
} from "@/shared/schemas/clinic";

export type Picker = {
  kind: ProposeRequest["kind"];
  doctorId?: string;
  visit?: Appointment;
  option?: SlotOption;
};
export function VisitPicker({
  action,
  close,
  submit,
}: {
  action: Picker;
  close: () => void;
  submit: (input: ProposeRequest) => void;
}) {
  const clinic = useClinic(),
    visits = useVisits();
  const [selected, select] = useState(action.visit);
  const [choice, choose] = useState(action.doctorId);
  const [day, setDay] = useState(action.option?.date ?? "");
  const info = clinic.data;
  const doctorId = selected?.doctorId ?? choice ?? info?.doctors[0]?.id ?? "";
  const date = day || selected?.date || info?.today || "";
  const booking = action.kind === "BOOK";
  const cancel = action.kind === "CANCEL";
  const slots = useQuery({
    queryKey: ["times", doctorId, date],
    queryFn: () => getSlots(doctorId, date),
    enabled:
      !action.option &&
      !!doctorId &&
      !!date &&
      !cancel &&
      (booking || !!selected),
    refetchOnWindowFocus: true,
  });
  const upcoming = visits.data?.filter(
    (a) =>
      a.status === "BOOKED" &&
      info &&
      a.date + a.time > info.today + info.nowTime,
  );
  const option = action.option;
  const matches = upcoming?.filter((a) => a.doctorId === option?.doctorId);
  const title = option
    ? "Review available time"
    : booking
      ? "Book a visit"
      : cancel
        ? "Cancel a visit"
        : "Reschedule a visit";
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <DialogContent
        title={title}
        description="You’ll review the details before anything changes."
      >
        {clinic.isError || visits.isError ? (
          <Retry
            what="clinic details"
            retry={() => {
              clinic.refetch();
              visits.refetch();
            }}
          />
        ) : !info || !upcoming ? (
          <PickerSkeleton />
        ) : option ? (
          <div className="grid gap-3">
            <p className="bg-accent rounded-xl p-3 font-medium">
              {option.doctorName}
              <br />
              {longDate(option.date)} at {option.time}
            </p>
            {matches?.map((a) => (
              <button
                className="action py-3"
                key={a.id}
                onClick={() =>
                  submit({
                    kind: "RESCHEDULE",
                    appointmentId: a.id,
                    date: option.date,
                    time: option.time,
                  })
                }
              >
                Move visit from {a.dateLabel} at {a.time}
              </button>
            ))}
            <button
              className="action solid"
              onClick={() =>
                submit({
                  kind: "BOOK",
                  doctorId: option.doctorId,
                  date: option.date,
                  time: option.time,
                })
              }
            >
              Book as a new visit
            </button>
          </div>
        ) : !booking && !selected ? (
          <div className="grid gap-2">
            {!upcoming.length && (
              <p className="hint">You have no upcoming appointments.</p>
            )}
            {upcoming.map((a) => (
              <button
                key={a.id}
                className="action py-3"
                onClick={() =>
                  cancel
                    ? submit({ kind: "CANCEL", appointmentId: a.id })
                    : select(a)
                }
              >
                {a.doctorName} · {a.dateLabel} at {a.time}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid gap-4">
            {selected ? (
              <p className="bg-accent rounded-xl p-3 text-sm">
                Current visit · {selected.doctorName}
                <br />
                {longDate(selected.date)} at {selected.time}
              </p>
            ) : (
              <label className="grid gap-1 text-sm font-medium">
                Doctor
                <select
                  className="control w-full"
                  value={doctorId}
                  onChange={(e) => choose(e.target.value)}
                >
                  {info.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} · {d.speciality}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-sm font-medium">
              {booking ? "Visit date" : "New date"}
              <input
                type="date"
                min={info.today}
                value={date}
                className="control w-full"
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <p className="hint">{longDate(date)} · Pakistan time</p>
            {slots.isError ? (
              <Retry what="available times" retry={() => slots.refetch()} />
            ) : !slots.data || slots.isFetching ? (
              <PickerSkeleton times />
            ) : slots.data.closedReason ? (
              <p role="status" className="hint">
                {slots.data.closedReason === "CLOSED_WEEKEND"
                  ? "The clinic is closed on weekends."
                  : "This doctor is off that day."}{" "}
                Choose another date.
                <button
                  className="action mt-3 block"
                  onClick={() => {
                    const next = new Date(date + "T12:00:00Z");
                    for (let i = 0; i < 7; i++) {
                      next.setUTCDate(next.getUTCDate() + 1);
                      if (
                        slots.data.doctor.workingDays.includes(
                          next.getUTCDay() || 7,
                        )
                      )
                        break;
                    }
                    setDay(next.toISOString().slice(0, 10));
                  }}
                >
                  Next working day
                </button>
              </p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {slots.data.slots.map((s) => (
                    <button
                      key={s.time}
                      className="action flex-col gap-0 py-2"
                      disabled={!s.free}
                      onClick={() =>
                        submit({
                          kind: action.kind,
                          appointmentId: selected?.id,
                          doctorId,
                          date,
                          time: s.time,
                        })
                      }
                    >
                      {s.time}
                      {!s.free && (
                        <small>
                          {selected?.date === date && selected.time === s.time
                            ? "Current"
                            : date + s.time <= info.today + info.nowTime
                              ? "Past"
                              : "Booked"}
                        </small>
                      )}
                    </button>
                  ))}
                </div>
                {slots.data.slots
                  .filter(
                    (s) =>
                      !s.free &&
                      date + s.time > info.today + info.nowTime &&
                      !upcoming.some(
                        (a) =>
                          a.doctorId === doctorId &&
                          a.date === date &&
                          a.time === s.time,
                      ),
                  )
                  .map((s) => (
                    <div
                      key={s.time}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      {s.time} · Booked
                      <WaitButton
                        slot={{
                          doctorId,
                          doctorName: slots.data.doctor.name,
                          date,
                          time: s.time,
                          label: longDate(date) + " " + s.time,
                        }}
                      />
                    </div>
                  ))}
                {!slots.data.slots.some((s) => s.free) && (
                  <p className="hint">No free times. Choose another date.</p>
                )}
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
