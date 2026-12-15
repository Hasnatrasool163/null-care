import "server-only";
import type { PoolClient, QueryResultRow } from "pg";
import { pool } from "../db";
import type { Appointment, ChangeLogEntry, Doctor, Role } from "@/shared/schemas/clinic";
import { dateLabel } from "./clock";
import { slotKey } from "./rules";

/** Pass a transaction client to run inside a transaction; default is the pool. */
export type Exec = Pick<PoolClient, "query">;
const run = async <T extends QueryResultRow>(ex: Exec | undefined, text: string, params: unknown[] = []) =>
  (await (ex ?? pool()).query<T>(text, params)).rows;

const DOCTOR_COLS = `d.id, d.name, d.speciality, d.working_days,
  to_char(d.start_time, 'HH24:MI') AS start_time, to_char(d.end_time, 'HH24:MI') AS end_time`;
type DoctorRow = {
  id: string; name: string; speciality: string; working_days: number[]; start_time: string; end_time: string;
};
const toDoctor = (r: DoctorRow): Doctor => ({
  id: r.id, name: r.name, speciality: r.speciality, workingDays: r.working_days,
  startTime: r.start_time, endTime: r.end_time,
});

export async function listDoctors(ex?: Exec): Promise<Doctor[]> {
  return (await run<DoctorRow>(ex, `SELECT ${DOCTOR_COLS} FROM doctors d ORDER BY d.name`)).map(toDoctor);
}

export async function getDoctor(id: string, ex?: Exec): Promise<Doctor | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await run<DoctorRow>(ex, `SELECT ${DOCTOR_COLS} FROM doctors d WHERE d.id = $1`, [id]);
  return r[0] ? toDoctor(r[0]) : null;
}

export async function getDoctorByUserId(userId: string): Promise<Doctor | null> {
  const r = await run<DoctorRow>(undefined, `SELECT ${DOCTOR_COLS} FROM doctors d WHERE d.user_id = $1`, [userId]);
  return r[0] ? toDoctor(r[0]) : null;
}

/** Fuzzy: "Dr Nadia", "nadia", "kashif mir", "Dr. Amna Farooq". */
export async function findDoctorByName(text: string): Promise<Doctor | null> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !["dr", "doctor", "doc", "dr."].includes(t));
  if (tokens.length === 0) return null;
  const docs = await listDoctors();
  const norm = (d: Doctor) => d.name.toLowerCase().replace(/[^a-z\s]/g, " ");
  const all = docs.filter((d) => tokens.every((t) => norm(d).split(/\s+/).some((w) => w.startsWith(t))));
  if (all.length === 1) return all[0];
  const any = docs.filter((d) => tokens.some((t) => t.length >= 3 && norm(d).split(/\s+/).includes(t)));
  return any.length === 1 ? any[0] : null;
}

export async function doctorsBySpeciality(s: "GENERAL" | "DENTIST" | "PAEDIATRICIAN" | string): Promise<Doctor[]> {
  const pattern = s.toUpperCase() === "GENERAL" ? "general%" : s.toUpperCase() === "DENTIST" ? "dentist%" : "paediatric%";
  return (
    await run<DoctorRow>(undefined, `SELECT ${DOCTOR_COLS} FROM doctors d WHERE lower(d.speciality) LIKE $1 ORDER BY d.name`, [pattern])
  ).map(toDoctor);
}

// ---------- appointments ----------
const short = (d: string, t: string) => `${dateLabel(d).replace(/ \d{4}$/, "")} ${t}`;
const byWho = (r: Role) => (r === "PATIENT" ? "patient" : r === "RECEPTION" ? "reception" : "doctor");
function formatChangeLabel(
  action: ChangeLogEntry["action"],
  oldDate: string | null,
  oldTime: string | null,
  byRole: Role,
): string {
  const who = byWho(byRole);
  if (action === "CREATED") return `Booked by ${who}`;
  if (action === "CANCELLED") return `Cancelled by ${who}`;
  return `Rescheduled from ${short(oldDate!, oldTime!)} by ${who}`;
}

const APPT_SELECT = `SELECT a.id, a.doctor_id, d.name AS doctor_name, d.speciality, a.patient_id, u.name AS patient_name,
  a.appt_date AS date, to_char(a.appt_time, 'HH24:MI') AS time, a.status, a.reason, a.booked_for, a.created_at,
  cl.action AS cl_action, cl.old_date AS cl_old_date, cl.old_time AS cl_old_time, cl.by_role AS cl_by_role
  FROM appointments a
  JOIN doctors d ON d.id = a.doctor_id
  JOIN users u ON u.id = a.patient_id
  LEFT JOIN LATERAL (
    SELECT action, old_date, to_char(old_time, 'HH24:MI') AS old_time, by_role
    FROM change_log
    WHERE appointment_id = a.id
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  ) cl ON true`;
type ApptRow = {
  id: string; doctor_id: string; doctor_name: string; speciality: string; patient_id: string; patient_name: string;
  date: string; time: string; status: "BOOKED" | "CANCELLED"; reason: string | null; booked_for: string | null;
  created_at: Date;
  cl_action: ChangeLogEntry["action"] | null;
  cl_old_date: string | null;
  cl_old_time: string | null;
  cl_by_role: Role | null;
};
const toAppt = (r: ApptRow): Appointment => ({
  id: r.id, doctorId: r.doctor_id, doctorName: r.doctor_name, speciality: r.speciality,
  patientId: r.patient_id, patientName: r.patient_name, date: r.date, time: r.time,
  dateLabel: dateLabel(r.date), status: r.status, reason: r.reason, bookedFor: r.booked_for,
  latestChange:
    r.cl_action && r.cl_by_role
      ? formatChangeLabel(r.cl_action, r.cl_old_date, r.cl_old_time, r.cl_by_role)
      : null,
  createdAt: new Date(r.created_at).toISOString(),
});
const ORDER = "ORDER BY a.appt_date, a.appt_time, d.name";

export async function getAppointment(id: string, ex?: Exec, lock = false): Promise<Appointment | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await run<ApptRow>(ex, `${APPT_SELECT} WHERE a.id = $1${lock ? " FOR UPDATE OF a" : ""}`, [id]);
  return r[0] ? toAppt(r[0]) : null;
}

export async function listAppointmentsForPatient(
  patientId: string,
  opts?: { status?: "BOOKED" | "CANCELLED" },
): Promise<Appointment[]> {
  const r = await run<ApptRow>(
    undefined,
    `${APPT_SELECT} WHERE a.patient_id = $1 AND ($2::text IS NULL OR a.status = $2) ${ORDER}`,
    [patientId, opts?.status ?? null],
  );
  return r.map(toAppt);
}

export async function listAppointments(filter: {
  patientId?: string;
  doctorId?: string;
  date?: string;
  status?: "BOOKED" | "CANCELLED";
}): Promise<Appointment[]> {
  const r = await run<ApptRow>(
    undefined,
    `${APPT_SELECT} WHERE ($1::uuid IS NULL OR a.patient_id = $1) AND ($2::uuid IS NULL OR a.doctor_id = $2)
       AND ($3::date IS NULL OR a.appt_date = $3) AND ($4::text IS NULL OR a.status = $4) ${ORDER}`,
    [filter.patientId ?? null, filter.doctorId ?? null, filter.date ?? null, filter.status ?? null],
  );
  return r.map(toAppt);
}

/** BOOKED times "HH:MM" of one doctor on one day. */
export async function takenTimes(doctorId: string, date: string, ex?: Exec): Promise<Set<string>> {
  const r = await run<{ t: string }>(
    ex,
    `SELECT to_char(appt_time, 'HH24:MI') AS t FROM appointments WHERE doctor_id = $1 AND appt_date = $2 AND status = 'BOOKED'`,
    [doctorId, date],
  );
  return new Set(r.map((x) => x.t));
}

/** Booked slots (as slotKey strings) of one doctor in a date range, inclusive. */
export async function takenKeys(doctorId: string, from: string, to: string, ex?: Exec): Promise<Set<string>> {
  const r = await run<{ d: string; t: string }>(
    ex,
    `SELECT appt_date AS d, to_char(appt_time, 'HH24:MI') AS t FROM appointments
     WHERE doctor_id = $1 AND appt_date BETWEEN $2 AND $3 AND status = 'BOOKED'`,
    [doctorId, from, to],
  );
  return new Set(r.map((x) => slotKey(x.d, x.t)));
}

/** Booked slots with patient names (reception day view). */
export async function bookedSlotsWithPatients(doctorId: string, date: string): Promise<Map<string, string>> {
  const r = await run<{ t: string; n: string }>(
    undefined,
    `SELECT to_char(a.appt_time, 'HH24:MI') AS t, u.name AS n FROM appointments a JOIN users u ON u.id = a.patient_id
     WHERE a.doctor_id = $1 AND a.appt_date = $2 AND a.status = 'BOOKED'`,
    [doctorId, date],
  );
  return new Map(r.map((x) => [x.t, x.n]));
}

/** Does this patient already hold a BOOKED appointment at that date+time (any doctor)? */
export async function patientBookedAt(
  patientId: string,
  date: string,
  time: string,
  excludeAppointmentId?: string,
  ex?: Exec,
): Promise<boolean> {
  const r = await run(
    ex,
    `SELECT 1 FROM appointments WHERE patient_id = $1 AND appt_date = $2 AND appt_time = $3 AND status = 'BOOKED'
       AND ($4::uuid IS NULL OR id <> $4) LIMIT 1`,
    [patientId, date, time, excludeAppointmentId ?? null],
  );
  return r.length > 0;
}

// ---------- change log ----------
export async function insertChangeLog(
  ex: Exec,
  e: {
    appointmentId: string;
    action: "CREATED" | "RESCHEDULED" | "CANCELLED";
    oldDate?: string | null; oldTime?: string | null; newDate?: string | null; newTime?: string | null;
    byUserId: string; byRole: Role;
  },
) {
  await run(
    ex,
    `INSERT INTO change_log (appointment_id, action, old_date, old_time, new_date, new_time, by_user_id, by_role)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [e.appointmentId, e.action, e.oldDate ?? null, e.oldTime ?? null, e.newDate ?? null, e.newTime ?? null, e.byUserId, e.byRole],
  );
}

type LogRow = {
  id: string; appointment_id: string; action: ChangeLogEntry["action"]; old_date: string | null;
  old_time: string | null; new_date: string | null; new_time: string | null; by_name: string | null;
  by_role: Role; created_at: Date;
};

export async function listChangeLog(appointmentId: string): Promise<ChangeLogEntry[]> {
  const r = await run<LogRow>(
    undefined,
    `SELECT c.id, c.appointment_id, c.action, c.old_date, to_char(c.old_time, 'HH24:MI') AS old_time,
       c.new_date, to_char(c.new_time, 'HH24:MI') AS new_time, u.name AS by_name, c.by_role, c.created_at
     FROM change_log c LEFT JOIN users u ON u.id = c.by_user_id
     WHERE c.appointment_id = $1 ORDER BY c.created_at, c.id`,
    [appointmentId],
  );
  return r.map((x) => ({
    id: x.id, appointmentId: x.appointment_id, action: x.action,
    oldDate: x.old_date, oldTime: x.old_time, newDate: x.new_date, newTime: x.new_time,
    byName: x.by_name ?? "Unknown", byRole: x.by_role, at: new Date(x.created_at).toISOString(),
    label: formatChangeLabel(x.action, x.old_date, x.old_time, x.by_role),
  }));
}
