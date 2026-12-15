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
import { useSyncExternalStore } from "react";
import { Offers } from "./waitlist";
import { toast } from "sonner";
import { Tooltip } from "@/components/ui/tooltip";
import { downloadCalendar } from "@/lib/clinic-api";
import {
  DoctorsSkeleton,
  longDate,
  Retry,
  useClinic,
  useVisits,
  VisitsSkeleton,
} from "./clinic";
import type { Picker } from "./visit-picker";
import type { Appointment } from "@/shared/schemas/clinic";

const subscribe = () => () => {};

export function Visits({ ask }: { ask: (action: Picker) => void }) {
  // The shell can finish fetching clinic data before this streamed section hydrates.
  // Keep the server's doctor skeleton for the initial hydration render.
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const clinic = useClinic(),
    visits = useVisits();
  const all = visits.data ?? [];
  const upcoming = all.filter(
    (a) =>
      a.status === "BOOKED" &&
      a.date + a.time >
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
            onClick={() => ask({ kind: "RESCHEDULE", visit: a })}
          >
            <CalendarClock size={15} />
            Reschedule
          </button>
          <button
            className="action"
            onClick={() => ask({ kind: "CANCEL", visit: a })}
          >
            <X size={14} />
            Cancel
          </button>
          <Tooltip content="Downloads a calendar invite (.ics) with the clinic address and a 1-day reminder. Open it to save to Apple, Google, or Outlook Calendar.">
            <button
              className="action px-2"
              aria-label="Add to calendar"
              onClick={() =>
                downloadCalendar(a)
                  .then(() =>
                    toast.success(
                      "Calendar invite downloaded — open the file to add it to your calendar with a 1-day reminder.",
                    ),
                  )
                  .catch(() =>
                    toast.error("Couldn’t download this appointment."),
                  )
              }
            >
              <CalendarPlus size={17} /> Add to calendar
            </button>
          </Tooltip>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <section id="visits" className="surface p-5">
        <h2 className="heading lineup">
          <CalendarDays size={19} className="text-primary" />
          My appointments
        </h2>
        <details className="mt-4 rounded-xl border p-3 text-sm">
          <summary className="text-primary cursor-pointer font-medium">
            Book or change without chat
          </summary>
          <p className="hint my-2">
            Choose a visit or find a free time. Review the details before
            confirming.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="action" onClick={() => ask({ kind: "BOOK" })}>
              New booking
            </button>
            {!!upcoming.length && (
              <>
                <button
                  className="action"
                  onClick={() => ask({ kind: "RESCHEDULE" })}
                >
                  Move a visit
                </button>
                <button
                  className="action"
                  onClick={() => ask({ kind: "CANCEL" })}
                >
                  Cancel a visit
                </button>
              </>
            )}
          </div>
        </details>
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
            <button className="action" onClick={() => ask({ kind: "BOOK" })}>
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
      <Offers ask={ask} />
      <section id="doctors" className="surface p-5">
        <h2 className="heading lineup">
          <Stethoscope className="text-primary" size={20} />
          Our doctors
        </h2>
        {!hydrated || clinic.isPending ? (
          <DoctorsSkeleton />
        ) : clinic.isError ? (
          <Retry what="doctors" retry={() => clinic.refetch()} />
        ) : (
          clinic.data.doctors.map((d) => (
            <button
              key={d.id}
              className="group hover:text-primary flex w-full items-center gap-3 border-b py-4 text-left last:border-0 last:pb-0"
              onClick={() => ask({ kind: "BOOK", doctorId: d.id })}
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
