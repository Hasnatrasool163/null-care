import "server-only";
import type {
  Appointment, ConfirmationCard, Doctor, ProposeResult, ReasonCode, Role, SlotOption,
} from "@/shared/schemas/clinic";
import { Errors } from "../http";
import { pool } from "../db";
import {
  addDays, clinicNowTime, clinicToday, dateLabel, isPast, longDateLabel, slotLabel,
} from "./clock";
import * as repo from "./clinic.repo";
import { createPending } from "./pending.repo";
import { getPatientOffer } from "./waitlist";
import { nearestAlternatives, slotGrid, validateSlot } from "./rules";

export type SessionUser = { id: string; name: string; role: Role };

const DAY_ABBR = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const at = (date: string, time: string) => `${longDateLabel(date)} at ${time}`;

/** Free, future slots near the requested one, as buttons (<= 4). */
export async function alternativeOptions(doctor: Doctor, date: string, time: string, n = 4): Promise<SlotOption[]> {
  const base = date < clinicToday() ? clinicToday() : date;
  const taken = await repo.takenKeys(doctor.id, base, addDays(base, 30));
  return nearestAlternatives(doctor, base, time, taken, n).map((s) => ({
    doctorId: doctor.id, doctorName: doctor.name, date: s.date, time: s.time, label: slotLabel(s.date, s.time),
  }));
}

/** Plain English fact line for a rejection (the AI layer re-renders it with templates). */
export function reasonMessage(code: ReasonCode, doctor: Doctor | null, date: string, time: string): string {
  const doc = doctor?.name ?? "The doctor";
  switch (code) {
    case "CLOSED_WEEKEND":
      return `The clinic is closed on ${longDateLabel(date)} (Saturday and Sunday).`;
    case "DOCTOR_NOT_WORKING":
      return `${doc} does not work on ${longDateLabel(date).split(" ")[0]}s (working days: ${(doctor?.workingDays ?? []).map((d) => DAY_ABBR[d]).join(", ")}).`;
    case "OUTSIDE_HOURS": {
      const grid = doctor ? slotGrid(doctor) : [];
      return `${doc} sees patients from ${doctor?.startTime} to ${doctor?.endTime} (last slot ${grid[grid.length - 1]}); ${time} is outside those hours.`;
    }
    case "NOT_ON_SLOT_GRID":
      return `Appointments start every 30 minutes; ${time} is not a slot start.`;
    case "IN_PAST":
      return `${at(date, time)} is not in the future (clinic time is now ${dateLabel(clinicToday())} ${clinicNowTime()}).`;
    case "SLOT_TAKEN":
      return `${doc} is already booked on ${at(date, time)}.`;
    case "PATIENT_CONFLICT":
      return `You already have an appointment on ${at(date, time)}.`;
    case "NO_APPOINTMENT":
      return "You have no upcoming booked appointment to change.";
    case "AMBIGUOUS_APPOINTMENT":
      return "You have more than one upcoming appointment.";
    case "NOTHING_TO_CHANGE":
      return `Your appointment is already on ${at(date, time)}.`;
    case "EXPIRED":
      return "This confirmation has expired. Nothing was changed.";
    case "NOT_PENDING":
      return "This confirmation is no longer active. Nothing was changed.";
  }
}

async function reject(
  code: ReasonCode,
  doctor: Doctor | null,
  date: string,
  time: string,
  withOptions = true,
  message?: string,
): Promise<ProposeResult> {
  const options = withOptions && doctor ? await alternativeOptions(doctor, date, time) : [];
  return { status: "REJECTED", reasonCode: code, message: message ?? reasonMessage(code, doctor, date, time), options };
}

/** Checks grid/hours/past, taken and own-conflict. Returns a ReasonCode or null. */
export async function checkSlot(
  patientId: string, doctor: Doctor, date: string, time: string, excludeAppointmentId?: string, ex?: repo.Exec, waitlistOfferId?: string,
): Promise<ReasonCode | null> {
  const bad = validateSlot(doctor, date, time);
  if (bad) return bad;
  if ((await repo.takenTimes(doctor.id, date, ex)).has(time)) return "SLOT_TAKEN";
  const { rows: held } = await (ex ?? pool()).query(
    `SELECT 1 FROM waitlist_offers WHERE doctor_id=$1 AND appt_date=$2 AND appt_time=$3
       AND status='OFFERED' AND expires_at>now() AND id IS DISTINCT FROM $4::uuid LIMIT 1`,
    [doctor.id, date, time, waitlistOfferId ?? null],
  );
  if (held.length) return "SLOT_TAKEN";
  if (await repo.patientBookedAt(patientId, date, time, excludeAppointmentId, ex)) return "PATIENT_CONFLICT";
  return null;
}

/** Picks the patient's upcoming BOOKED appointment: by id, or the only one. */
async function resolveAppointment(
  user: SessionUser, appointmentId?: string,
): Promise<{ appt: Appointment } | { rejected: ProposeResult }> {
  const mine = await repo.listAppointmentsForPatient(user.id, { status: "BOOKED" });
  if (appointmentId) {
    const a = mine.find((x) => x.id === appointmentId);
    if (!a) return { rejected: await reject("NO_APPOINTMENT", null, clinicToday(), clinicNowTime(), false) };
    return { appt: a };
  }
  const upcoming = mine.filter((a) => !isPast(a.date, a.time));
  if (upcoming.length === 0) return { rejected: await reject("NO_APPOINTMENT", null, clinicToday(), clinicNowTime(), false) };
  if (upcoming.length > 1) {
    const list = upcoming.map((a) => `${a.doctorName} on ${at(a.date, a.time)}`).join("; ");
    return {
      rejected: await reject("AMBIGUOUS_APPOINTMENT", null, clinicToday(), clinicNowTime(), false,
        `You have more than one upcoming appointment: ${list}.`),
    };
  }
  return { appt: upcoming[0] };
}

export async function planBook(
  user: SessionUser,
  input: { lang?: "roman_urdu" | "en"; doctorId: string; date: string; time: string; reason?: string | null; bookedFor?: string | null; waitlistOfferId?: string },
): Promise<ProposeResult> {
  const doctor = await repo.getDoctor(input.doctorId);
  if (!doctor) throw Errors.badRequest("Unknown doctor");
  let offerExpiresAt: string | undefined;
  if (input.waitlistOfferId) {
    const offer = await getPatientOffer(user.id, input.waitlistOfferId);
    if (!offer || offer.status !== "OFFERED" || new Date(offer.expires_at).getTime() <= Date.now() ||
      offer.doctor_id !== input.doctorId || offer.appt_date !== input.date || offer.appt_time !== input.time)
      throw Errors.conflict("This reserved opening has expired or is no longer available. Check your waitlist for updates.");
    offerExpiresAt = new Date(offer.expires_at).toISOString();
  }
  const code = await checkSlot(user.id, doctor, input.date, input.time, undefined, undefined, input.waitlistOfferId);
  if (code) return reject(code, doctor, input.date, input.time);
  const card = await createPending({
    userId: user.id,
    kind: "BOOK",
    payload: { lang: input.lang, doctorId: doctor.id, date: input.date, time: input.time, reason: input.reason ?? null, bookedFor: input.bookedFor ?? null, waitlistOfferId: input.waitlistOfferId },
    expiresAt: offerExpiresAt,
    buildCard: (pendingId, expiresAt): ConfirmationCard => ({
      pendingId, kind: "BOOK", doctorName: doctor.name, speciality: doctor.speciality,
      new: { date: input.date, time: input.time, label: slotLabel(input.date, input.time) },
      summary: `Book ${doctor.name} (${doctor.speciality}) on ${at(input.date, input.time)}.`,
      expiresAt, state: "PENDING",
    }),
  });
  return { status: "CARD", card };
}

export async function planReschedule(
  user: SessionUser,
  input: { lang?: "roman_urdu" | "en"; appointmentId?: string; date?: string; time?: string },
): Promise<ProposeResult> {
  const r = await resolveAppointment(user, input.appointmentId);
  if ("rejected" in r) return r.rejected;
  const appt = r.appt;
  const doctor = (await repo.getDoctor(appt.doctorId))!;
  const date = input.date ?? appt.date;
  const time = input.time ?? appt.time;
  if (date === appt.date && time === appt.time) return reject("NOTHING_TO_CHANGE", doctor, date, time);
  const code = await checkSlot(user.id, doctor, date, time, appt.id);
  if (code) return reject(code, doctor, date, time);
  const card = await createPending({
    userId: user.id,
    kind: "RESCHEDULE",
    payload: { lang: input.lang, appointmentId: appt.id, doctorId: doctor.id, date, time },
    buildCard: (pendingId, expiresAt): ConfirmationCard => ({
      pendingId, kind: "RESCHEDULE", doctorName: doctor.name, speciality: doctor.speciality,
      old: { date: appt.date, time: appt.time, label: slotLabel(appt.date, appt.time) },
      new: { date, time, label: slotLabel(date, time) },
      summary: `Move your appointment with ${doctor.name} from ${at(appt.date, appt.time)} to ${at(date, time)}.`,
      expiresAt, state: "PENDING",
    }),
  });
  return { status: "CARD", card };
}

export async function planCancel(
  user: SessionUser,
  input: { lang?: "roman_urdu" | "en"; appointmentId?: string },
): Promise<ProposeResult> {
  const r = await resolveAppointment(user, input.appointmentId);
  if ("rejected" in r) return r.rejected;
  const appt = r.appt;
  const card = await createPending({
    userId: user.id,
    kind: "CANCEL",
    payload: { lang: input.lang, appointmentId: appt.id, doctorId: appt.doctorId },
    buildCard: (pendingId, expiresAt): ConfirmationCard => ({
      pendingId, kind: "CANCEL", doctorName: appt.doctorName, speciality: appt.speciality,
      old: { date: appt.date, time: appt.time, label: slotLabel(appt.date, appt.time) },
      summary: `Cancel your appointment with ${appt.doctorName} on ${at(appt.date, appt.time)}.`,
      expiresAt, state: "PENDING",
    }),
  });
  return { status: "CARD", card };
}

