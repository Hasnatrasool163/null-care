"use client";
import { WaitButton } from "./waitlist";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, CalendarClock, CalendarX2, Hourglass } from "lucide-react";
import { Dialog, DialogContent } from "./ui/dialog";
import { Button } from "./ui/button";
import { Monogram } from "./ui/misc";
import { PickerSkeleton, Retry, dayParts, longDate, useClinic, useVisits } from "./clinic";
import { getSlots } from "@/lib/clinic-api";
import { cn } from "@/lib/utils";
import type { Appointment, ProposeRequest, SlotOption } from "@/shared/schemas/clinic";

export type Picker = {
  kind: ProposeRequest["kind"];
  doctorId?: string;
  visit?: Appointment;
  option?: SlotOption;
  waitlistOfferId?: string;
};

function shift(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function VisitRow({ a, onClick, icon: Icon }: { a: Appointment; onClick: () => void; icon: typeof CalendarClock }) {
  const d = dayParts(a.date);
  return (
    <button
      onClick={onClick}
      className="group bg-card hover:border-primary/50 hover:bg-accent/40 flex w-full min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition-colors"
    >
      <span className="bg-muted grid w-14 shrink-0 place-items-center rounded-lg py-1.5 text-center leading-tight">
        <span className="text-muted-foreground text-[10px] font-semibold uppercase">{d.short}</span>
        <span className="font-display text-xl font-medium">{d.day}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{a.doctorName}</span>
        <span className="text-muted-foreground block truncate text-xs">
          {a.dateLabel} at <span className="time">{a.time}</span>
        </span>
      </span>
      <Icon size={18} className="text-muted-foreground group-hover:text-primary shrink-0" aria-hidden="true" />
    </button>
  );
}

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
    enabled: !action.option && !!doctorId && !!date && !cancel && (booking || !!selected),
    refetchOnWindowFocus: true,
  });
  const upcoming = visits.data?.filter(
    (a) => a.status === "BOOKED" && info && a.date + a.time > info.today + info.nowTime,
  );
  const option = action.option;
  const matches = upcoming?.filter((a) => a.doctorId === option?.doctorId);
  const doctor = info?.doctors.find((d) => d.id === doctorId);
  const dirty =
    selected !== action.visit || choice !== action.doctorId || day !== (action.option?.date ?? "");

  const title = option
    ? action.waitlistOfferId
      ? "Your reserved opening"
      : "Review available time"
    : booking
      ? "Book a visit"
      : cancel
        ? "Cancel a visit"
        : "Reschedule a visit";
  const step =
    option || cancel
      ? null
      : booking
        ? "Choose a doctor, a day, then a free time."
        : selected
          ? "Step 2 of 2 · Pick the new time."
          : "Step 1 of 2 · Which visit should move?";

  const free = slots.data?.slots.filter((s) => s.free).length ?? 0;
  const taken =
    slots.data && info && upcoming
      ? slots.data.slots.filter(
          (s) =>
            !s.free &&
            !s.reserved &&
            date + s.time > info.today + info.nowTime &&
            !upcoming.some((a) => a.doctorId === doctorId && a.date === date && a.time === s.time),
        )
      : [];

  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent
        title={title}
        description={
          <>
            {step && <span className="text-foreground block font-medium">{step}</span>}
            You’ll review the details before anything changes.
          </>
        }
        guard={{
          when: dirty,
          title: "Discard this choice?",
          text: "Nothing has been booked or changed yet. Your appointments stay exactly as they are.",
        }}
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
            <div className="bg-accent text-accent-foreground flex items-center gap-3 rounded-xl p-4">
              <Monogram name={option.doctorName} className="bg-card" />
              <div className="min-w-0">
                <p className="font-semibold">{option.doctorName}</p>
                <p className="text-sm">
                  {longDate(option.date)} at <span className="time font-semibold">{option.time}</span>
                </p>
              </div>
            </div>
            {action.waitlistOfferId && (
              <p className="bg-sun-soft text-sun-foreground flex items-start gap-2 rounded-lg p-3 text-sm">
                <Hourglass size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                This opening is held for you while you review it. Accepting shows the usual confirmation.
              </p>
            )}
            {!!matches?.length && !action.waitlistOfferId && <p className="eyebrow mt-1">Use it for an existing visit</p>}
            {!action.waitlistOfferId && matches?.map((a) => (
              <Button
                variant="outline"
                className="h-auto justify-start py-3 text-left whitespace-normal"
                key={a.id}
                onClick={() =>
                  submit({ kind: "RESCHEDULE", appointmentId: a.id, date: option.date, time: option.time })
                }
              >
                <CalendarClock size={16} aria-hidden="true" />
                Move visit from {a.dateLabel} at {a.time}
              </Button>
            ))}
            <Button
              size="lg"
              onClick={() =>
                submit({
                  kind: "BOOK",
                  doctorId: option.doctorId,
                  date: option.date,
                  time: option.time,
                  waitlistOfferId: action.waitlistOfferId,
                })
              }
            >
              {action.waitlistOfferId ? "Accept reserved offer" : "Book as a new visit"}
            </Button>
          </div>
        ) : !booking && !selected ? (
          <div className="grid gap-2">
            {!upcoming.length ? (
              <div className="rounded-xl border border-dashed p-6 text-center">
                <p className="font-medium">You have no upcoming appointments.</p>
                <p className="hint mt-1">There’s nothing to {cancel ? "cancel" : "move"} right now.</p>
              </div>
            ) : (
              upcoming.map((a) => (
                <VisitRow
                  key={a.id}
                  a={a}
                  icon={cancel ? CalendarX2 : ChevronRight}
                  onClick={() => (cancel ? submit({ kind: "CANCEL", appointmentId: a.id }) : select(a))}
                />
              ))
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            {selected ? (
              <div className="bg-muted/70 flex items-center gap-3 rounded-xl p-3">
                <Monogram name={selected.doctorName} className="bg-card size-9" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="eyebrow !text-[10px]">Current visit</p>
                  <p className="truncate font-medium">
                    {selected.doctorName} · {selected.dateLabel} <span className="time">{selected.time}</span>
                  </p>
                </div>
                {!action.visit && (
                  <Button size="sm" variant="ghost" onClick={() => select(undefined)}>
                    <ArrowLeft size={14} aria-hidden="true" />
                    Change
                  </Button>
                )}
              </div>
            ) : (
              <label className="grid gap-1.5 text-sm font-medium">
                Doctor
                <span className="relative">
                  <select
                    className="control w-full appearance-none pr-9"
                    value={doctorId}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {info.doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} · {d.speciality}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" aria-hidden="true" />
                </span>
                {doctor && (
                  <span className="text-muted-foreground text-xs font-normal">
                    Sees patients {doctor.workingDays.map((d) => ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][d]).join(", ")} ·{" "}
                    <span className="time">
                      {doctor.startTime}–{doctor.endTime}
                    </span>
                  </span>
                )}
              </label>
            )}
            <div className="grid gap-1.5 text-sm font-medium">
              <label htmlFor="visit-date">{booking ? "Visit date" : "New date"}</label>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label="Previous day"
                  disabled={date <= info.today}
                  onClick={() => setDay(shift(date, -1))}
                >
                  <ChevronLeft size={16} />
                </Button>
                <input
                  id="visit-date"
                  type="date"
                  min={info.today}
                  value={date}
                  className="control w-full min-w-0 flex-1"
                  onChange={(e) => setDay(e.target.value)}
                />
                <Button
                  variant="outline"
                  size="icon"
                  className="size-11 shrink-0"
                  aria-label="Following day"
                  onClick={() => setDay(shift(date, 1))}
                >
                  <ChevronRight size={16} />
                </Button>
              </div>
              <span className="text-muted-foreground text-xs font-normal">
                {longDate(date)} · Pakistan time (PKT)
              </span>
            </div>

            {slots.isError ? (
              <Retry what="available times" retry={() => slots.refetch()} />
            ) : !slots.data || slots.isFetching ? (
              <PickerSkeleton times />
            ) : slots.data.closedReason ? (
              <div role="status" className="bg-muted/60 rounded-xl p-4 text-sm">
                <p className="font-medium">
                  {slots.data.closedReason === "CLOSED_WEEKEND"
                    ? "The clinic is closed on weekends."
                    : `${slots.data.doctor.name} is off that day.`}
                </p>
                <p className="text-muted-foreground mt-0.5">Choose another date.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    const next = new Date(date + "T12:00:00Z");
                    for (let i = 0; i < 7; i++) {
                      next.setUTCDate(next.getUTCDate() + 1);
                      if (slots.data.doctor.workingDays.includes(next.getUTCDay() || 7)) break;
                    }
                    setDay(next.toISOString().slice(0, 10));
                  }}
                >
                  Next working day
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-medium">Times</p>
                  <p className="text-muted-foreground text-xs">
                    {free ? `${free} free · 30 min each` : "Fully booked"}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.data.slots.map((s) => {
                    const current = selected?.date === date && selected.time === s.time;
                    const past = date + s.time <= info.today + info.nowTime;
                    const note = s.free ? null : current ? "Current" : past ? "Past" : s.reserved ? "Held" : "Taken";
                    return (
                      <button
                        key={s.time}
                        disabled={!s.free}
                        aria-label={s.free ? undefined : `${s.time} ${note}`}
                        className={cn(
                          "flex h-14 flex-col items-center justify-center rounded-md border text-sm transition-all",
                          s.free
                            ? "bg-card border-primary/30 hover:bg-primary hover:text-primary-foreground hover:border-primary motion-safe:active:scale-95 font-semibold"
                            : current
                              ? "bg-accent text-accent-foreground border-primary/40 border-dashed"
                              : "bg-muted/60 text-muted-foreground border-transparent",
                        )}
                        onClick={() =>
                          submit({ kind: action.kind, appointmentId: selected?.id, doctorId, date, time: s.time })
                        }
                      >
                        <span className={cn("time", !s.free && !current && "line-through decoration-1 opacity-70")}>
                          {s.time}
                        </span>
                        {note && (
                          <span aria-hidden="true" className="text-[10px] font-medium tracking-wide uppercase">
                            {note}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {!free && <p className="hint">No free times. Choose another date or join the waitlist below.</p>}
                {!!taken.length && (
                  <details className="group rounded-xl border">
                    <summary className="flex list-none items-center justify-between px-3 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
                      Want a taken time? Join its waitlist
                      <ChevronDown size={15} className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="divide-y border-t">
                      {taken.map((s) => (
                        <div key={s.time} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                          <span className="time font-medium">{s.time}</span>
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
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
