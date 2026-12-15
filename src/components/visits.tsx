"use client";
import {
  CalendarPlus,
  CalendarClock,
  CalendarX2,
  CalendarDays,
  ChevronDown,
  Download,
  Plus,
  X,
} from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { WaitlistPanel } from "./waitlist";
import { toast } from "sonner";
import { downloadCalendar } from "@/lib/clinic-api";
import {
  DoctorsSkeleton,
  dayParts,
  longDate,
  Retry,
  useClinic,
  useVisits,
  VisitsSkeleton,
} from "./clinic";
import type { Picker } from "./visit-picker";
import type { Appointment } from "@/shared/schemas/clinic";
import { Button } from "./ui/button";
import { Monogram } from "./ui/misc";
import { useReveal } from "@/lib/motion";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

function relative(date: string, today: string) {
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1 && days < 7) return `In ${days} days`;
  return dayParts(date).weekday;
}

function addMinutes(time: string, n: number) {
  const [h, m] = time.split(":").map(Number);
  const t = h * 60 + m + n;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

function VisitTicket({
  a,
  today,
  ask,
  next,
}: {
  a: Appointment;
  today: string;
  ask: (action: Picker) => void;
  next: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const d = dayParts(a.date);
  return (
    <article
      data-reveal
      aria-label={`${a.doctorName}, ${longDate(a.date)} at ${a.time}`}
      className={cn(
        "bg-card shadow-elev-1 relative overflow-hidden rounded-xl border",
        next && "border-primary/35",
      )}
    >
      {next && <div className="bg-primary h-1" aria-hidden="true" />}
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
        <div className="min-w-0">
          <p className="eyebrow">{relative(a.date, today)}</p>
          <p className="time mt-1.5 text-[34px] leading-none font-semibold tracking-tight">
            {a.time}
            <span className="text-muted-foreground ml-1.5 text-sm font-normal">–{addMinutes(a.time, 30)}</span>
          </p>
          <p className="mt-1.5 text-sm">
            <span className="font-medium">{d.weekday}</span>, {d.day} {d.month}
          </p>
        </div>
        <span className="tag bg-success/12 text-success">Booked</span>
      </div>
      <div className="flex min-w-0 items-center gap-3 px-4 pt-3 pb-4">
        <Monogram name={a.doctorName} className="size-9" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{a.doctorName}</p>
          <p className="text-muted-foreground truncate text-xs">{a.speciality}</p>
        </div>
      </div>
      {(a.bookedFor || a.reason) && (
        <dl className="text-muted-foreground -mt-1 space-y-0.5 px-4 pb-3 text-xs">
          {a.bookedFor && (
            <div>
              <dt className="inline font-medium">For </dt>
              <dd className="inline">{a.bookedFor}</dd>
            </div>
          )}
          {a.reason && (
            <div>
              <dt className="sr-only">Reason</dt>
              <dd>“{a.reason}”</dd>
            </div>
          )}
        </dl>
      )}
      <div className="perforation" style={{ ["--notch" as string]: "var(--background)" }} />
      <div className="flex gap-2 p-3">
        <Button
          size="sm"
          variant="outline"
          className="flex-1"
          onClick={() => ask({ kind: "RESCHEDULE", visit: a })}
        >
          <CalendarClock size={15} aria-hidden="true" />
          Reschedule
        </Button>
        <Button
          size="sm"
          variant="destructive-outline"
          onClick={() => ask({ kind: "CANCEL", visit: a })}
        >
          <X size={14} aria-hidden="true" />
          Cancel
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="size-9"
          aria-label="Add to calendar"
          tooltip="Downloads a calendar invite (.ics) with the clinic address and a 1-day reminder. Open it to save to Apple, Google, or Outlook Calendar."
          loading={saving}
          onClick={() => {
            setSaving(true);
            downloadCalendar(a)
              .then(() => toast.success("Calendar invite downloaded", { description: "Open the file to add it to your calendar with a 1-day reminder." }))
              .catch(() => toast.error("Couldn’t download this appointment. Try again."))
              .finally(() => setSaving(false));
          }}
        >
          {!saving && <Download size={16} />}
        </Button>
      </div>
    </article>
  );
}

export function Visits({ ask }: { ask: (action: Picker) => void }) {
  // The shell can finish fetching clinic data before this streamed section hydrates.
  // Keep the server's skeleton for the initial hydration render.
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const clinic = useClinic(),
    visits = useVisits();
  const all = visits.data ?? [];
  const now = (clinic.data?.today ?? "") + (clinic.data?.nowTime ?? "");
  const upcoming = all
    .filter((a) => a.status === "BOOKED" && a.date + a.time > now)
    .sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
  const past = all.filter((a) => !upcoming.includes(a));
  const scope = useRef<HTMLDivElement>(null);
  useReveal(scope, [visits.isSuccess && clinic.isSuccess]);
  const loading = !hydrated || visits.isPending || clinic.isPending;

  return (
    <div ref={scope} className="space-y-6">
      <section id="visits" aria-labelledby="visits-title" className="scroll-mt-4">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 id="visits-title" className="font-display text-2xl leading-tight font-medium">
              My appointments
            </h2>
            <p className="text-muted-foreground text-xs">
              {loading
                ? "Loading your visits…"
                : upcoming.length
                  ? `${upcoming.length} upcoming · 30 minutes each`
                  : "Nothing booked yet"}
            </p>
          </div>
          <Button size="sm" variant="ink" onClick={() => ask({ kind: "BOOK" })} aria-label="New booking">
            <Plus size={15} aria-hidden="true" />
            New
          </Button>
        </div>

        {loading ? (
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
          <div className="space-y-3">
            {upcoming.map((a, i) => (
              <VisitTicket key={a.id} a={a} today={clinic.data!.today} ask={ask} next={i === 0} />
            ))}
          </div>
        ) : (
          <div data-reveal className="bg-card/60 rounded-xl border border-dashed p-6 text-center">
            <span className="bg-accent text-accent-foreground mx-auto grid size-11 place-items-center rounded-full">
              <CalendarDays size={20} aria-hidden="true" />
            </span>
            <p className="mt-3 font-medium">No upcoming appointments.</p>
            <p className="text-muted-foreground mx-auto mt-1 max-w-[16rem] text-sm">
              Ask the assistant, or pick a doctor and a free time yourself.
            </p>
            <Button className="mt-4" onClick={() => ask({ kind: "BOOK" })}>
              <CalendarPlus size={16} aria-hidden="true" />
              Book a visit
            </Button>
          </div>
        )}

        {!loading && !!upcoming.length && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="ghost" className="border border-dashed" onClick={() => ask({ kind: "RESCHEDULE" })}>
              <CalendarClock size={15} aria-hidden="true" />
              Move a visit
            </Button>
            <Button size="sm" variant="ghost" className="border border-dashed" onClick={() => ask({ kind: "CANCEL" })}>
              <CalendarX2 size={15} aria-hidden="true" />
              Cancel a visit
            </Button>
          </div>
        )}

        {!!past.length && (
          <details className="group mt-4 rounded-xl border">
            <summary className="text-muted-foreground hover:text-foreground flex list-none items-center justify-between px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
              Past and cancelled ({past.length})
              <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="divide-y border-t">
              {past.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="time text-muted-foreground w-12 shrink-0">{a.time}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate", a.status === "CANCELLED" && "line-through decoration-1")}>
                      {a.doctorName}
                    </span>
                    <span className="text-muted-foreground block text-xs">{a.dateLabel}</span>
                  </span>
                  <span className={cn("tag", a.status === "CANCELLED" ? "tag-danger" : "tag-muted")}>
                    {a.status === "CANCELLED" ? "Cancelled" : "Past"}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <WaitlistPanel ask={ask} />

      <section id="doctors" aria-labelledby="doctors-title" className="surface scroll-mt-4 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-2">
          <h2 id="doctors-title" className="font-display text-xl font-medium">
            Our doctors
          </h2>
          <p className="text-muted-foreground text-xs">Tap to book</p>
        </div>
        {loading ? (
          <div className="mt-2">
            <DoctorsSkeleton />
          </div>
        ) : clinic.isError ? (
          <Retry className="mt-3" what="doctors" retry={() => clinic.refetch()} />
        ) : (
          <div className="mt-2 divide-y">
            {clinic.data!.doctors.map((d) => (
              <button
                key={d.id}
                aria-label={`Book with ${d.name}, ${d.speciality}`}
                className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-3.5 text-left transition-colors hover:bg-accent/50"
                onClick={() => ask({ kind: "BOOK", doctorId: d.id })}
              >
                <Monogram
                  name={d.name}
                  className="group-hover:bg-primary group-hover:text-primary-foreground transition-colors"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{d.name}</span>
                  <span className="text-muted-foreground block truncate text-xs">{d.speciality}</span>
                  <span className="mt-1.5 flex gap-1" aria-hidden="true">
                    {["M", "T", "W", "T", "F"].map((l, i) => (
                      <span
                        key={i}
                        className={cn(
                          "grid h-5 w-6 place-items-center rounded text-[10px] font-semibold",
                          d.workingDays.includes(i + 1)
                            ? "bg-primary/15 text-primary"
                            : "bg-muted text-muted-foreground/50",
                        )}
                      >
                        {l}
                      </span>
                    ))}
                  </span>
                </span>
                <span className="time text-muted-foreground shrink-0 text-xs">
                  {d.startTime}–{d.endTime}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
