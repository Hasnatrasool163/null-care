import "server-only";
import type { Appointment, ReasonCode, SlotsResponse } from "@/shared/schemas/clinic";
import { CLINIC_NAME, CLINIC_TZ } from "@/shared/schemas/clinic";
import { Errors } from "../http";
import { clinicToday, isPast, weekdayOf } from "./clock";
import * as repo from "./clinic.repo";
import { fromMinutes, slotGrid, toMinutes } from "./rules";
import { query } from "../db";
import { processExpiredWaitlistOffers } from "./waitlist";

/** Slot grid + free/booked for one doctor and day. Patient names only for RECEPTION. */
export async function getSlots(
  viewer: { role: "RECEPTION" | "PATIENT" | "DOCTOR" },
  doctorId: string,
  date: string,
): Promise<SlotsResponse> {
  const doctor = await repo.getDoctor(doctorId);
  if (!doctor) throw Errors.notFound("Doctor not found");
  const wd = weekdayOf(date);
  let closedReason: ReasonCode | undefined;
  if (wd > 5) closedReason = "CLOSED_WEEKEND";
  else if (!doctor.workingDays.includes(wd)) closedReason = "DOCTOR_NOT_WORKING";
  if (closedReason) return { doctor, date, closedReason, slots: [] };

  const withNames = viewer.role === "RECEPTION";
  await processExpiredWaitlistOffers();
  const booked = withNames
    ? await repo.bookedSlotsWithPatients(doctor.id, date)
    : new Map([...(await repo.takenTimes(doctor.id, date))].map((t) => [t, ""]));
  const reservedRows = await query<{ time: string }>(
    `SELECT to_char(appt_time,'HH24:MI') AS time FROM waitlist_offers
     WHERE doctor_id=$1 AND appt_date=$2 AND status='OFFERED' AND expires_at>now()`,
    [doctor.id, date],
  );
  const reserved = new Set(reservedRows.map((r) => r.time));
  const slots = slotGrid(doctor).map((time) => {
    const taken = booked.has(time);
    const onHold = reserved.has(time);
    const free = !taken && !onHold && !isPast(date, time);
    return withNames && taken
      ? { time, free, patientName: booked.get(time) }
      : onHold
        ? { time, free, reserved: true }
        : { time, free };
  });
  return { doctor, date, slots };
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const compact = (date: string, time: string) => `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;

/** iCalendar (RFC 5545) for one appointment: 30 minutes in Asia/Karachi, 1-day reminder. */
export function buildIcs(a: Appointment): string {
  const end = fromMinutes(toMinutes(a.time) + 30);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ShifaCare Family Clinic//Booking Assistant//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    `TZID:${CLINIC_TZ}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0500",
    "TZOFFSETTO:+0500",
    "TZNAME:PKT",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${a.id}@shifacare.example`,
    `DTSTAMP:${clinicToday().replace(/-/g, "")}T000000Z`,
    `DTSTART;TZID=${CLINIC_TZ}:${compact(a.date, a.time)}`,
    `DTEND;TZID=${CLINIC_TZ}:${compact(a.date, end)}`,
    `SUMMARY:${esc(`Appointment with ${a.doctorName} (${a.speciality})`)}`,
    `DESCRIPTION:${esc(`${a.speciality} appointment for ${a.bookedFor ?? a.patientName}${a.reason ? `. Reason: ${a.reason}` : ""}`)}`,
    `LOCATION:${esc(CLINIC_NAME)}`,
    `STATUS:${a.status === "BOOKED" ? "CONFIRMED" : "CANCELLED"}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Appointment tomorrow",
    "TRIGGER:-P1D",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

