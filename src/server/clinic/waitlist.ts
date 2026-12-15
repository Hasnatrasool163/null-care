import "server-only";
import { query } from "../db";
import { clinicToday, clinicNowTime, slotLabel } from "./clock";
import type { SlotOption } from "@/shared/schemas/clinic";

export async function waitlist(patient: string, offersOnly = false) {
  const rows = await query<Omit<SlotOption, "label">>(
    `SELECT w.doctor_id AS "doctorId", d.name AS "doctorName", w.appt_date AS date,
 to_char(w.appt_time,'HH24:MI') AS time FROM waitlist w JOIN doctors d ON d.id=w.doctor_id
 WHERE w.patient_id=$1 AND (w.appt_date,w.appt_time)>($2::date,$3::time)
 AND (NOT $4::boolean OR NOT EXISTS (
 SELECT 1 FROM appointments a WHERE a.status='BOOKED' AND a.appt_date=w.appt_date AND a.appt_time=w.appt_time
 AND (a.doctor_id=w.doctor_id OR a.patient_id=w.patient_id)))
 ORDER BY w.appt_date,w.appt_time`,
    [patient, clinicToday(), clinicNowTime(), offersOnly],
  );
  return rows.map((r) => ({ ...r, label: slotLabel(r.date, r.time) }));
}
