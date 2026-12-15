"use client";
import {
  CalendarDays,
  CalendarPlus,
  Stethoscope,
  Clock3,
  CalendarCheck,
  CalendarClock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { downloadCalendar, USE_MOCKS } from "@/lib/clinic-api";
import { DoctorsSkeleton, longDate, Retry, useClinic, useVisits, VisitsSkeleton } from "./clinic";
import type { Appointment } from "@/shared/schemas/clinic";

export function Visits({
  name,
  ask,
}: {
  name: string;
  ask: (text: string) => void;
}) {
  const clinic = useClinic(),
    visits = useVisits();
  const all = (visits.data ?? []).filter(
    (a) => !USE_MOCKS || a.patientName === name,
  );
  const upcoming = all.filter(
    (a) =>
      a.status === "BOOKED" &&
      a.date + a.time >=
        (clinic.data?.today ?? "") + (clinic.data?.nowTime ?? ""),
  );
  const past = all.filter((a) => !upcoming.includes(a));
  function visit(a: Appointment) {
    return (
      <div
        key={a.id}
        className="border-primary/15 bg-accent/45 mt-4 space-y-3 rounded-xl border p-4"
      >
        <div className="lineup justify-between">
          <strong className="text-sm font-semibold">{a.doctorName}</strong>
          <span className="tag text-success bg-white">
            <CalendarCheck size={13} />
            Booked
          </span>
        </div>
        <p className="hint -mt-2">{a.speciality}</p>
        <div className="space-y-1.5 text-sm font-medium">
          <div className="lineup">
            <CalendarDays size={16} className="text-primary" />
            {longDate(a.date)}
          </div>
          <div className="lineup">
            <Clock3 size={16} className="text-primary" />
            {a.time} · 30 min
          </div>
        </div>
        {a.bookedFor && <p className="hint">For {a.bookedFor}</p>}
        {a.reason && <p className="hint wrap-anywhere">{a.reason}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            className="action flex-1"
            onClick={() =>
              ask(
                "Move my appointment with " +
                  a.doctorName +
                  " on " +
                  longDate(a.date) +
                  " at " +
                  a.time +
                  " to ",
              )
            }
          >
            <CalendarClock size={15} />
            Reschedule
          </button>
          <button
            className="action"
            onClick={() =>
              ask(
                "Cancel my appointment with " +
                  a.doctorName +
                  " on " +
                  longDate(a.date) +
                  " at " +
                  a.time,
              )
            }
          >
            <X size={14} />
            Cancel
          </button>
          <button
            className="action px-2"
            title="Add to calendar"
            aria-label="Add to calendar"
            onClick={() =>
              downloadCalendar(a).catch(() =>
                toast.error("Couldn’t download this appointment."),
              )
            }
          >
            <CalendarPlus size={17} />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <section className="surface p-5">
        <h2 className="heading lineup">
          <CalendarDays size={19} className="text-primary" />
          My appointments
        </h2>
        {visits.isPending || clinic.isPending ? (
          <VisitsSkeleton />
        ) : visits.isError || clinic.isError ? (
          <Retry
            what="appointments"
            retry={() => {
              visits.refetch();
              clinic.refetch();
            }}
          />
        ) : upcoming.length ? (
          upcoming.map(visit)
        ) : (
          <div className="hint mt-4 space-y-3">
            <p>No upcoming appointments.</p>
            <button
              className="action"
              onClick={() => ask("Book an appointment")}
            >
              Book a visit
            </button>
          </div>
        )}
        {!!past.length && (
          <details className="hint mt-4">
            <summary>Past and cancelled ({past.length})</summary>
            {past.map((a) => (
              <p key={a.id} className="mt-3">
                {a.doctorName} ·{" "}
                {a.status === "CANCELLED" ? "Cancelled" : "Past"}
                <br />
                {a.dateLabel} · {a.time}
              </p>
            ))}
          </details>
        )}
      </section>
      <section className="surface p-5">
        <h2 className="heading lineup">
          <Stethoscope className="text-primary" size={20} />
          Our doctors
        </h2>
        {clinic.isPending ? (
          <DoctorsSkeleton />
        ) : clinic.isError ? (
          <Retry what="doctors" retry={() => clinic.refetch()} />
        ) : (
          clinic.data.doctors.map((d) => (
            <button
              key={d.id}
              className="group hover:text-primary flex w-full items-center gap-3 border-b py-4 text-left last:border-0 last:pb-0"
              onClick={() => ask("Book an appointment with " + d.name + " ")}
            >
              <span className="tag group-hover:bg-primary size-10 shrink-0 justify-center text-sm group-hover:text-white">
                {d.name
                  .replace(/^Dr\.? /, "")
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </span>
              <span>
                <strong className="text-sm font-semibold">{d.name}</strong>
                <span className="hint block">{d.speciality}</span>
                <span className="text-muted-foreground mt-1 block text-xs">
                  {d.workingDays
                    .map(
                      (i) =>
                        ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][
                          i
                        ],
                    )
                    .join(", ")}{" "}
                  · {d.startTime}–{d.endTime}
                </span>
              </span>
            </button>
          ))
        )}
      </section>
    </div>
  );
}
