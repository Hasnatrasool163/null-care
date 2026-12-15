"use client";
import { useNavigation } from "./navigation";
import { ChangeHistory, exportRows } from "./change-history";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { RotateCcw, ChevronRight, Table2, CalendarDays } from "lucide-react";
import { toast } from "sonner";
import {
  getSlots,
  getAppointmentHistory,
  resetDemoData,
} from "@/lib/clinic-api";
import type { Appointment, ClinicInfo, Doctor } from "@/shared/schemas/clinic";
import { Dialog, DialogTrigger, DialogClose, DialogContent } from "./ui/dialog";
import {
  HistorySkeleton,
  Retry,
  SlotsSkeleton,
  ScheduleSkeleton,
  TableSkeleton,
  useClinic,
  useVisits,
  longDate,
} from "./clinic";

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
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!reset.isPending) {
          reset.reset();
          set(v);
        }
      }}
    >
      <DialogTrigger id="reset-demo" className="action text-destructive">
        <RotateCcw size={15} />
        Reset demo data
      </DialogTrigger>
      <DialogContent
        title="Reset demo data?"
        description="This restores the three original appointments and clears all chats, pending changes and history for everyone. This cannot be undone."
      >
        {reset.isError && (
          <p className="fail">
            Couldn’t verify the reset. Refresh and check before trying again.
          </p>
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <DialogClose className="action" disabled={reset.isPending}>
            Go back
          </DialogClose>
          <button
            className="action danger"
            disabled={reset.isPending}
            onClick={() => reset.mutate()}
          >
            {reset.isPending ? "Restoring…" : "Reset demo data"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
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
      title={a.patientName}
      description={
        a.doctorName +
        " · " +
        a.speciality +
        " · " +
        a.dateLabel +
        " at " +
        a.time
      }
    >
      <p className="hint wrap-anywhere">
        {a.bookedFor} {a.reason}
      </p>
      <h3 className="mt-4 mb-3 font-semibold">Change history</h3>
      {history.isPending ? (
        <HistorySkeleton />
      ) : history.isError ? (
        <Retry what="history" retry={() => history.refetch()} />
      ) : (
        <ChangeHistory visit={a} entries={history.data} />
      )}
    </DialogContent>
  );
}
function Slots({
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
  return (
    <div className="surface space-y-3 p-5">
      <h3 className="font-semibold">{doctor.name}</h3>
      <p className="hint">{doctor.speciality}</p>
      {q.isPending ? (
        <SlotsSkeleton />
      ) : q.isError ? (
        <Retry what="schedule" retry={() => q.refetch()} />
      ) : q.data.closedReason ? (
        <p className="hint">
          {q.data.closedReason === "CLOSED_WEEKEND"
            ? "Clinic closed"
            : "Not working today"}
        </p>
      ) : (
        q.data.slots.map((s) => (
          <div
            key={s.time}
            className={
              "lineup justify-between rounded-xl p-3 text-sm " +
              (s.free
                ? "border"
                : "bg-accent text-accent-foreground font-medium")
            }
          >
            <span>{s.time}</span>
            <span className="wrap-anywhere">
              {s.patientName ??
                (date + s.time <= info.today + info.nowTime
                  ? "Past"
                  : s.free
                    ? "Available"
                    : "Booked")}
            </span>
          </div>
        ))
      )}
    </div>
  );
}
const row =
  "grid items-center gap-2 text-left text-sm md:grid-cols-[1fr_1.15fr_1fr_100px_20px]";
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

  const selected = date || info.today;
  const filtered = visits.filter(
    (a) =>
      (!doctor || doctor === a.doctorId) &&
      (!date || a.date === date) &&
      (!status || status === a.status),
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="control"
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
          className="control"
          aria-label="Appointment date"
          type="date"
          value={day ? selected : date}
          onChange={(e) => setDate(e.target.value)}
        />
        {!day && (
          <select
            className="control"
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        )}
        <button
          className="action text-primary border-none bg-transparent"
          onClick={() => {
            setDoctor("");
            setDate("");
            setStatus("");
          }}
        >
          Clear filters
        </button>
        {!day && (
          <button
            className="action"
            disabled={!filtered.length}
            onClick={() =>
              exportRows("appointments", [
                [
                  "Patient",
                  "Doctor",
                  "Speciality",
                  "Date",
                  "Time (PKT)",
                  "Status",
                  "Reason",
                ],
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
            Export CSV
          </button>
        )}
        <div className="lineup md:ml-auto">
          <button
            className="action aria-pressed:bg-primary aria-pressed:text-white"
            aria-pressed={!day}
            onClick={() => setDay(false)}
          >
            <Table2 size={16} />
            Table
          </button>
          <button
            className="action aria-pressed:bg-primary aria-pressed:text-white"
            aria-pressed={day}
            onClick={() => setDay(true)}
          >
            <CalendarDays size={16} />
            Day schedule
          </button>
        </div>
      </div>
      {day ? (
        <>
          <h2 className="heading">{longDate(selected)}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {info.doctors
              .filter((d) => !doctor || doctor === d.id)
              .map((d) => (
                <Slots key={d.id} doctor={d} date={selected} info={info} />
              ))}
          </div>
        </>
      ) : (
        <section className="surface overflow-hidden">
          <h2 className="p-5 font-semibold">
            {filtered.length} appointment{filtered.length === 1 ? "" : "s"}
          </h2>
          <div
            className={
              row +
              " bg-muted text-muted-foreground hidden px-5 py-3 font-medium md:grid"
            }
          >
            <span>Patient</span>
            <span>Doctor</span>
            <span>Date & time</span>
            <span>Status</span>
          </div>
          {!filtered.length && (
            <p className="hint p-6 text-center">
              {visits.length
                ? "No appointments match these filters."
                : "No appointments yet."}
            </p>
          )}
          {filtered.map((a) => (
            <Dialog key={a.id} onOpenChange={(open) => view(open ? a.id : "")}>
              <DialogTrigger
                className={row + " hover:bg-accent/40 w-full border-t p-5"}
              >
                <span className="font-semibold">
                  {a.patientName}
                  <small className="hint block font-normal wrap-anywhere">
                    {a.reason}
                  </small>
                </span>
                <span>
                  {a.doctorName}
                  <small className="hint block">{a.speciality}</small>
                </span>
                <span>
                  {a.dateLabel} · {a.time}
                  {a.latestChange && (
                    <small className="hint block">{a.latestChange}</small>
                  )}
                </span>
                <span>
                  <span
                    className={
                      a.status === "BOOKED"
                        ? "tag"
                        : "tag bg-muted text-muted-foreground"
                    }
                  >
                    {a.status === "BOOKED" ? "Booked" : "Cancelled"}
                  </span>
                </span>
                <ChevronRight size={17} className="hidden md:block" />
              </DialogTrigger>
              {viewing === a.id && <History visit={a} />}
            </Dialog>
          ))}
        </section>
      )}
    </>
  );
}
export function Staff({ doctor }: { doctor?: string }) {
  const [day, setDay] = useState(false);
  const [today, setToday] = useState(false);
  useNavigation((action) => {
    if (action === "reset")
      return document.getElementById("reset-demo")?.click();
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
  const upcoming = appointments.filter(
    (a) =>
      (!today || a.date === clinic.data?.today) &&
      a.status === "BOOKED" &&
      a.date + a.time >
        (clinic.data?.today ?? "") + (clinic.data?.nowTime ?? ""),
  );
  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4 py-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {doctor
              ? today
                ? "Today’s schedule"
                : "My schedule"
              : "Appointments"}
          </h1>
          <p className="hint mt-1">
            {doctor ?? "Select an appointment to review its history."}
          </p>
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
      {clinic.isPending || visits.isPending ? (
        doctor ? (
          <ScheduleSkeleton />
        ) : (
          <TableSkeleton />
        )
      ) : clinic.isError || visits.isError ? (
        <Retry
          what="appointments"
          retry={() => {
            clinic.refetch();
            visits.refetch();
          }}
        />
      ) : doctor ? (
        <>
          {!upcoming.length && (
            <div className="surface p-6">No upcoming appointments.</div>
          )}
          {[...new Set(upcoming.map((a) => a.date))].map((date) => (
            <section key={date} className="surface">
              <h2 className="heading p-5">{longDate(date)}</h2>
              {upcoming
                .filter((a) => a.date === date)
                .map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center gap-4 border-t p-5"
                  >
                    <span className="tag">{a.time}</span>
                    <strong>{a.patientName}</strong>
                    <span className="hint wrap-anywhere">
                      {a.bookedFor} {a.reason ?? "No reason provided"}
                    </span>
                  </div>
                ))}
            </section>
          ))}
        </>
      ) : (
        <Reception
          day={day}
          setDay={setDay}
          key={revision}
          info={clinic.data}
          visits={appointments}
        />
      )}
    </div>
  );
}
