"use client";
import { useNavigation } from "./navigation";
import { ChangeHistory, exportRows } from "./change-history";
import { useRef, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  SearchX,
  Table2,
  CalendarCheck2,
  CloudOff,
  Inbox,
} from "lucide-react";
import { toast } from "sonner";
import {
  getSlots,
  getAppointmentHistory,
  resetDemoData,
} from "@/lib/clinic-api";
import type { Appointment, ClinicInfo, Doctor } from "@/shared/schemas/clinic";
import { Dialog, DialogTrigger, DialogContent, ConfirmDialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { LiveDot, Monogram, Spinner } from "./ui/misc";
import { Retry, useClinic, useVisits, longDate } from "./clinic";
import { WaitlistAdmin } from "./waitlist-admin";
import {
  DoctorBodySkeleton,
  HistorySkeleton,
  ROW_GRID,
  ReceptionBodySkeleton,
  SlotListSkeleton,
} from "./staff-skeletons";
import { useReveal } from "@/lib/motion";
import { cn } from "@/lib/utils";

const DAY = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekday = (ymd: string) => new Date(ymd + "T12:00:00Z").getUTCDay() || 7;
function addDays(ymd: string, n: number) {
  const d = new Date(ymd + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function endOf(time: string) {
  const [h, m] = time.split(":").map(Number);
  const t = h * 60 + m + 30;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/* ---------- Shared pieces ---------- */

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string; icon: typeof Table2 }[];
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-card inline-flex w-full shrink-0 rounded-lg border p-1 sm:w-auto"
    >
      {options.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className="text-muted-foreground hover:text-foreground aria-pressed:bg-ink aria-pressed:text-background inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors sm:flex-none"
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

function EmptyNote({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: typeof Inbox;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="animate-page-in px-6 py-12 text-center">
      <span className="bg-muted text-muted-foreground mx-auto grid size-12 place-items-center rounded-full">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="font-display mt-3 text-lg font-medium">{title}</p>
      <p className="hint mx-auto mt-1 max-w-sm">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** "Live · refreshes every 20s · Updated 09:00:12" with refresh / failure states. */
function LiveLine({
  updatedAt,
  fetching,
  failed,
  retry,
}: {
  updatedAt: number;
  fetching: boolean;
  failed: boolean;
  retry: () => void;
}) {
  if (failed)
    return (
      <p role="status" className="text-destructive flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <CloudOff className="size-4" aria-hidden="true" />
        Couldn’t refresh · showing the list from {clock(updatedAt)}
        <button className="font-medium underline underline-offset-2" onClick={retry}>
          Try again
        </button>
      </p>
    );
  return (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {fetching ? <Spinner className="text-primary size-3.5" /> : <LiveDot />}
      <span>Live · refreshes every 20s</span>
      {!!updatedAt && (
        <span className="time text-xs">· Updated {clock(updatedAt)}</span>
      )}
    </p>
  );
}

/* ---------- Reception ---------- */

function Reset({ restored }: { restored: () => void }) {
  const [open, set] = useState(false);
  const client = useQueryClient();
  const reset = useMutation({
    mutationFn: resetDemoData,
    onSuccess: async () => {
      restored();
      await client.invalidateQueries();
      set(false);
      toast.success("Demo restored to three appointments.");
    },
  });
  return (
    <>
      <Button id="reset-demo" variant="destructive-outline" onClick={() => set(true)}>
        <RotateCcw className="size-4" aria-hidden="true" />
        Reset demo data
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(v) => {
          reset.reset();
          set(v);
        }}
        danger
        title="Reset demo data?"
        description="This restores the three original appointments and clears all chats, pending changes and history for everyone. This cannot be undone."
        confirmLabel="Reset demo data"
        pendingLabel="Restoring…"
        pending={reset.isPending}
        error={
          reset.isError &&
          "Couldn’t verify the reset. Refresh and check before trying again."
        }
        onConfirm={() => reset.mutate()}
      >
        <dl className="bg-muted/60 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-lg p-4 text-sm">
          <dt className="eyebrow pt-0.5">Restores</dt>
          <dd>The 3 seeded appointments</dd>
          <dt className="eyebrow pt-0.5">Clears</dt>
          <dd>Chats, pending confirmations and change history</dd>
        </dl>
      </ConfirmDialog>
    </>
  );
}

function History({ visit: a }: { visit: Appointment }) {
  const history = useQuery({
    queryKey: ["history", a.id],
    queryFn: () => getAppointmentHistory(a.id),
    staleTime: 5000,
    refetchInterval: 20000,
  });
  return (
    <DialogContent
      className="sm:max-w-xl"
      title={a.patientName}
      description={
        a.doctorName + " · " + a.speciality + " · " + a.dateLabel + " at " + a.time
      }
    >
      <div className="space-y-6">
        <div className="bg-muted/60 grid gap-3 rounded-xl p-4 text-sm sm:grid-cols-3">
          <div>
            <p className="eyebrow">Status</p>
            <p className="mt-1">
              <StatusTag status={a.status} />
            </p>
          </div>
          <div>
            <p className="eyebrow">Booked for</p>
            <p className="mt-1">{a.bookedFor ?? "The patient"}</p>
          </div>
          <div>
            <p className="eyebrow">Reason</p>
            <p className="mt-1">{a.reason ?? "Not given"}</p>
          </div>
        </div>
        <div>
          <h3 className="font-display mb-4 text-lg font-medium">Change history</h3>
          {history.isPending ? (
            <HistorySkeleton />
          ) : history.isError ? (
            <Retry what="history" retry={() => history.refetch()} />
          ) : (
            <ChangeHistory visit={a} entries={history.data} />
          )}
        </div>
      </div>
    </DialogContent>
  );
}

function StatusTag({ status }: { status: Appointment["status"] }) {
  return status === "BOOKED" ? (
    <span className="tag">
      <span className="bg-primary size-1.5 rounded-full" aria-hidden="true" />
      Booked
    </span>
  ) : (
    <span className="tag tag-muted">Cancelled</span>
  );
}

function SlotColumn({
  doctor,
  date,
  info,
}: {
  doctor: Doctor;
  date: string;
  info: ClinicInfo;
}) {
  const q = useQuery({
    queryKey: ["slots", doctor.id, date],
    queryFn: () => getSlots(doctor.id, date),
    staleTime: 5000,
    refetchInterval: 20000,
    refetchOnWindowFocus: true,
  });
  const slots = q.data?.closedReason ? [] : (q.data?.slots ?? []);
  const booked = slots.filter((s) => !s.free).length;
  return (
    <section data-reveal className="surface flex min-w-0 flex-col overflow-hidden">
      <header className="flex items-center gap-3 p-4">
        <Monogram name={doctor.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{doctor.name}</h3>
          <p className="hint truncate text-xs">{doctor.speciality}</p>
        </div>
        {!!slots.length && (
          <span className="time text-muted-foreground text-xs" title="Booked of total slots">
            {booked}/{slots.length}
          </span>
        )}
      </header>
      <div className="bg-muted h-1" aria-hidden="true">
        <div
          className="bg-primary h-full transition-[width] duration-700 ease-out"
          style={{ width: slots.length ? `${(booked / slots.length) * 100}%` : 0 }}
        />
      </div>
      {q.isPending ? (
        <SlotListSkeleton />
      ) : q.isError ? (
        <div className="p-4">
          <Retry what="schedule" retry={() => q.refetch()} />
        </div>
      ) : q.data.closedReason ? (
        <div className="px-5 py-10 text-center">
          <CalendarOff className="text-muted-foreground mx-auto size-6" aria-hidden="true" />
          <p className="mt-2 font-medium">
            {q.data.closedReason === "CLOSED_WEEKEND" ? "Clinic closed" : "Not working today"}
          </p>
          <p className="hint mx-auto mt-1 max-w-[16rem] text-xs">
            {q.data.closedReason === "CLOSED_WEEKEND"
              ? "ShifaCare is closed on Saturdays and Sundays. Pick a weekday."
              : `${doctor.name.replace(/^Dr\.?\s*/, "Dr. ")} sees patients on ${doctor.workingDays
                  .map((d) => DAY[d])
                  .join(", ")}, ${doctor.startTime}–${doctor.endTime}.`}
          </p>
        </div>
      ) : (
        <ol className="space-y-1.5 p-3" aria-label={`${doctor.name} slots`}>
          {q.data.slots.map((s) => {
            const past = date + s.time <= info.today + info.nowTime;
            return (
              <li key={s.time} className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2">
                <span className={cn("time text-xs", past ? "text-muted-foreground/70" : "text-muted-foreground")}>
                  {s.time}
                </span>
                {!s.free ? (
                  <div
                    className={cn(
                      "flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2 text-sm",
                      past
                        ? "bg-accent text-accent-foreground"
                        : "bg-primary text-primary-foreground shadow-elev-1",
                    )}
                  >
                    <span className="min-w-0 font-medium">{s.patientName ?? (s.reserved ? "Waitlist offer reserved" : "Booked")}</span>
                    {past && <span className="text-xs opacity-80">Past</span>}
                  </div>
                ) : past ? (
                  <div
                    className="text-muted-foreground flex min-h-11 items-center rounded-md px-3 text-xs"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(135deg, color-mix(in srgb, var(--foreground) 7%, transparent) 0 6px, transparent 6px 12px)",
                    }}
                  >
                    Past
                  </div>
                ) : (
                  <div className="border-input text-muted-foreground flex min-h-11 items-center rounded-md border border-dashed px-3 text-xs">
                    Available
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function StatStrip({ info, visits }: { info: ClinicInfo; visits: Appointment[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, [], { stagger: 0.05 });
  const now = info.today + info.nowTime;
  const booked = visits.filter((a) => a.status === "BOOKED");
  const today = booked.filter((a) => a.date === info.today);
  const later = today.filter((a) => a.date + a.time > now).length;
  const upcoming = booked.filter((a) => a.date + a.time > now).length;
  const cancelled = visits.filter((a) => a.status === "CANCELLED").length;
  const wd = weekday(info.today);
  const onDuty = info.doctors.filter((d) => d.workingDays.includes(wd)).length;
  const stats = [
    { label: "Today", value: today.length, hint: later ? `${later} still to come` : "Nothing left today" },
    { label: "Upcoming", value: upcoming, hint: "Booked, across all doctors" },
    { label: "Cancelled", value: cancelled, hint: "Kept for the record" },
    {
      label: "On duty today",
      value: `${onDuty}/${info.doctors.length}`,
      hint: wd > 5 ? "Clinic closed today" : "Doctors seeing patients",
    },
  ];
  return (
    <div
      ref={ref}
      className="bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border lg:grid-cols-4"
    >
      {stats.map((s, i) => (
        <div key={s.label} data-reveal className={cn("bg-card p-4 sm:p-5", i === 0 && "bg-accent/50")}>
          <p className="eyebrow">{s.label}</p>
          <p className="font-display time mt-1.5 text-[32px] leading-none font-medium">{s.value}</p>
          <p className="hint mt-2 text-xs">{s.hint}</p>
        </div>
      ))}
    </div>
  );
}

function Reception({
  day,
  setDay,
  info,
  visits,
}: {
  day: boolean;
  setDay: (day: boolean) => void;
  info: ClinicInfo;
  visits: Appointment[];
}) {
  const [viewing, view] = useState("");
  const [doctor, setDoctor] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");
  const body = useRef<HTMLDivElement>(null);
  useReveal(body, [day, doctor]);

  const selected = date || info.today;
  const active = [doctor, date, !day && status].filter(Boolean).length;
  const filtered = visits.filter(
    (a) =>
      (!doctor || doctor === a.doctorId) &&
      (!date || a.date === date) &&
      (!status || status === a.status),
  );
  const columns = info.doctors.filter((d) => !doctor || doctor === d.id);

  return (
    <div className="space-y-5">
      <StatStrip info={info} visits={visits} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented
          label="View"
          value={day ? "day" : "table"}
          onChange={(v) => setDay(v === "day")}
          options={[
            { id: "table", label: "Table", icon: Table2 },
            { id: "day", label: "Day schedule", icon: CalendarDays },
          ]}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:ml-auto">
          <select
            className="control col-span-2 w-full sm:w-52"
            aria-label="Doctor"
            value={doctor}
            onChange={(e) => setDoctor(e.target.value)}
          >
            <option value="">All doctors</option>
            {info.doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <input
            className={cn("control w-full sm:w-44", day && "col-span-2 sm:col-span-1")}
            aria-label="Appointment date"
            type="date"
            value={day ? selected : date}
            onChange={(e) => setDate(e.target.value)}
          />
          {!day && (
            <select
              className="control w-full sm:w-40"
              aria-label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="BOOKED">Booked</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          )}
          <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
            <Button
              variant="ghost"
              className="text-primary"
              disabled={!active}
              onClick={() => {
                setDoctor("");
                setDate("");
                setStatus("");
              }}
            >
              Clear filters
            </Button>
            {!!active && (
              <span className="tag tag-sun" aria-live="polite">
                {plural(active, "filter")} on
              </span>
            )}
          </div>
        </div>
      </div>

      <div ref={body}>
        {day ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-medium">
                {longDate(selected)}
                {selected === info.today && (
                  <span className="tag tag-sun ml-2 align-middle font-sans">Today</span>
                )}
              </h2>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Previous day"
                  onClick={() => setDate(addDays(selected, -1))}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  disabled={selected === info.today}
                  onClick={() => setDate(info.today)}
                >
                  Clinic today
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Next day"
                  onClick={() => setDate(addDays(selected, 1))}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
            <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-hidden="true">
              <span className="lineup gap-1.5"><span className="bg-primary size-3 rounded-sm" />Booked</span>
              <span className="lineup gap-1.5"><span className="border-input size-3 rounded-sm border border-dashed" />Available</span>
              <span className="lineup gap-1.5"><span className="bg-muted size-3 rounded-sm" />Past</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {columns.map((d) => (
                <SlotColumn key={d.id} doctor={d} date={selected} info={info} />
              ))}
            </div>
          </div>
        ) : (
          <section data-reveal className="surface overflow-hidden">
            <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-5">
              <div className="flex min-w-0 items-baseline gap-2">
                <h2 className="font-display text-xl font-medium">
                  {plural(filtered.length, "appointment")}
                </h2>
                {active > 0 && filtered.length !== visits.length && (
                  <p className="hint text-xs">of {visits.length}</p>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={!filtered.length}
                onClick={() =>
                  exportRows("appointments", [
                    ["Patient", "Doctor", "Speciality", "Date", "Time (PKT)", "Status", "Reason"],
                    ...filtered.map((a) => [
                      a.patientName,
                      a.doctorName,
                      a.speciality,
                      a.date,
                      a.time,
                      a.status,
                      a.reason ?? "",
                    ]),
                  ])
                }
              >
                <Download className="size-4" aria-hidden="true" />
                Export CSV
              </Button>
            </div>
            {!!filtered.length && (
              <div
                aria-hidden="true"
                className={cn(
                  ROW_GRID,
                  "bg-muted/60 eyebrow hidden border-t py-2.5 md:grid",
                )}
              >
                <span>Patient</span>
                <span>Doctor</span>
                <span>Date &amp; time</span>
                <span>Status</span>
              </div>
            )}
            {!filtered.length &&
              (visits.length ? (
                <EmptyNote
                  icon={SearchX}
                  title="No appointments match these filters."
                  text="Try another doctor or date, or clear the filters to see every booking."
                  action={
                    <Button
                      variant="outline"
                      onClick={() => {
                        setDoctor("");
                        setDate("");
                        setStatus("");
                      }}
                    >
                      Show all appointments
                    </Button>
                  }
                />
              ) : (
                <EmptyNote
                  icon={Inbox}
                  title="No appointments yet."
                  text="Bookings made by patients in chat appear here automatically."
                />
              ))}
            <ul>
              {filtered.map((a, i) => (
                <li
                  key={a.id}
                  className="animate-page-in border-t"
                  style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
                >
                  <Dialog onOpenChange={(open) => view(open ? a.id : "")}>
                    <DialogTrigger
                      className={cn(
                        ROW_GRID,
                        "group hover:bg-accent/40 focus-visible:bg-accent/40 w-full text-left text-sm transition-colors",
                        a.status === "CANCELLED" && "text-muted-foreground",
                      )}
                    >
                      <span className="col-start-1 row-start-1 min-w-0">
                        <span className="text-foreground block font-semibold">{a.patientName}</span>
                        {(a.bookedFor || a.reason) && (
                          <small className="hint block text-xs">
                            {[a.bookedFor && `For ${a.bookedFor}`, a.reason].filter(Boolean).join(" · ")}
                          </small>
                        )}
                      </span>
                      <span className="col-start-2 row-start-1 justify-self-end md:col-start-4 md:justify-self-start">
                        <StatusTag status={a.status} />
                      </span>
                      <span className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:col-start-2 md:row-start-1">
                        {a.doctorName}
                        <small className="hint block text-xs">{a.speciality}</small>
                      </span>
                      <span className="col-span-2 row-start-3 min-w-0 md:col-span-1 md:col-start-3 md:row-start-1">
                        <span className={cn(a.status === "CANCELLED" && "line-through decoration-1")}>
                          {a.dateLabel} · <span className="time">{a.time}</span>
                        </span>
                        {a.latestChange && (
                          <small className="hint block text-xs">{a.latestChange}</small>
                        )}
                      </span>
                      <ChevronRight
                        className="text-muted-foreground hidden size-4 transition-transform group-hover:translate-x-0.5 md:col-start-5 md:row-start-1 md:block"
                        aria-hidden="true"
                      />
                    </DialogTrigger>
                    {viewing === a.id && <History visit={a} />}
                  </Dialog>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------- Doctor ---------- */

function Agenda({
  info,
  visits,
  today,
  setToday,
}: {
  info: ClinicInfo;
  visits: Appointment[];
  today: boolean;
  setToday: (v: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, [today]);
  const now = info.today + info.nowTime;
  const upcoming = visits.filter(
    (a) =>
      (!today || a.date === info.today) &&
      a.status === "BOOKED" &&
      a.date + a.time > now,
  );
  const next = upcoming[0];
  const dates = [...new Set(upcoming.map((a) => a.date))];
  return (
    <div ref={ref} className="space-y-5">
      <div data-reveal className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Schedule range"
          value={today ? "today" : "all"}
          onChange={(v) => setToday(v === "today")}
          options={[
            { id: "all", label: "Upcoming", icon: CalendarDays },
            { id: "today", label: "Today", icon: CalendarCheck2 },
          ]}
        />
        <p className="hint">
          {upcoming.length
            ? `${plural(upcoming.length, "patient")} · next at ${next.time}, ${next.dateLabel}`
            : today
              ? `Clinic date ${info.todayLabel}`
              : "Read-only · changes come from patients and reception"}
        </p>
      </div>
      {!upcoming.length ? (
        <div data-reveal className="surface">
          {today ? (
            <EmptyNote
              icon={CalendarCheck2}
              title="No more appointments today."
              text="Your day is clear. New bookings appear here automatically within 20 seconds."
              action={
                <Button variant="outline" onClick={() => setToday(false)}>
                  Show all upcoming
                </Button>
              }
            />
          ) : (
            <EmptyNote
              icon={CalendarDays}
              title="No upcoming appointments."
              text="When a patient books with you, the visit appears here automatically within 20 seconds."
            />
          )}
        </div>
      ) : (
        dates.map((date, g) => {
          const rows = upcoming.filter((a) => a.date === date);
          const [weekdayName, ...rest] = longDate(date).split(" ");
          return (
            <section
              key={date}
              className="surface animate-page-in overflow-hidden"
              style={{ animationDelay: `${Math.min(g, 5) * 60}ms` }}
            >
              <header className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <h2 className="font-display text-2xl leading-tight font-medium">
                    {weekdayName.replace(/,$/, "")}
                  </h2>
                  <p className="hint text-xs">{rest.join(" ")}</p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {date === info.today && <span className="tag tag-sun">Today</span>}
                  <span className="tag tag-muted">{plural(rows.length, "patient")}</span>
                </div>
              </header>
              <ol>
                {rows.map((a) => {
                  const isNext = a.id === next.id;
                  return (
                    <li
                      key={a.id}
                      className={cn(
                        "relative grid grid-cols-[72px_minmax(0,1fr)] gap-4 border-t px-5 py-4 sm:grid-cols-[88px_minmax(0,1fr)]",
                        isNext && "bg-sun-soft/45",
                      )}
                    >
                      {isNext && (
                        <span className="bg-sun absolute inset-y-0 left-0 w-1" aria-hidden="true" />
                      )}
                      <div>
                        <p className="time text-2xl leading-none font-medium">{a.time}</p>
                        <p className="time text-muted-foreground mt-1.5 text-xs">to {endOf(a.time)}</p>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="font-semibold">{a.patientName}</strong>
                          {isNext && <span className="tag tag-sun">Next</span>}
                        </div>
                        <p className="hint mt-1">
                          {[a.bookedFor && `For ${a.bookedFor}`, a.reason ?? "No reason provided"]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })
      )}
    </div>
  );
}

/* ---------- Page ---------- */

export function Staff({ doctor }: { doctor?: string }) {
  const [day, setDay] = useState(false);
  const [today, setToday] = useState(false);
  const [showWaitlist, setShowWaitlist] = useState(false);
  useNavigation((action) => {
    if (action === "reset") return document.getElementById("reset-demo")?.click();
    setShowWaitlist(action === "waitlist");
    setDay(action === "day");
    setToday(action === "today");
    document.querySelector("main")?.scrollTo(0, 0);
  });
  const [revision, refresh] = useState(0);
  const clinic = useClinic(),
    visits = useVisits();
  const appointments = [...(visits.data ?? [])].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
  const ready = !!clinic.data && !!visits.data;
  const retry = () => {
    clinic.refetch();
    visits.refetch();
  };

  if (showWaitlist) return <WaitlistAdmin role={doctor ? "DOCTOR" : "RECEPTION"} />;
  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
        <div className="min-w-0">
          <p className="eyebrow">{doctor ? "Doctor’s schedule" : "Reception desk"}</p>
          <h1 className="font-display mt-2 text-[34px] leading-none font-medium sm:text-[40px]">
            {doctor ? (today ? "Today’s schedule" : "My schedule") : "Appointments"}
          </h1>
          <div className="mt-3">
            {ready ? (
              <LiveLine
                updatedAt={visits.dataUpdatedAt}
                fetching={visits.isFetching}
                failed={visits.isRefetchError || clinic.isRefetchError}
                retry={retry}
              />
            ) : (
              <p className="hint">
                {doctor ?? "Select an appointment to review its history."}
              </p>
            )}
          </div>
        </div>
        {!doctor && (
          <Reset
            restored={() => {
              setDay(false);
              refresh((n) => n + 1);
            }}
          />
        )}
      </header>
      {!ready ? (
        clinic.isError || visits.isError ? (
          <div className="surface p-5">
            <Retry what="appointments" retry={retry} />
          </div>
        ) : doctor ? (
          <DoctorBodySkeleton />
        ) : (
          <ReceptionBodySkeleton />
        )
      ) : doctor ? (
        <Agenda info={clinic.data!} visits={appointments} today={today} setToday={setToday} />
      ) : (
        <Reception
          day={day}
          setDay={setDay}
          key={revision}
          info={clinic.data!}
          visits={appointments}
        />
      )}
    </div>
  );
}
