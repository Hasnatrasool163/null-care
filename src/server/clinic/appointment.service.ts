import "server-only";
import { confirmedUrdu, declined, rejection } from "./ai/templates";
import type {
  Appointment, ConfirmationCard, ConfirmResult, DeclineResult, ReasonCode, SlotOption,
} from "@/shared/schemas/clinic";
import { Errors } from "../http";
import { tx } from "../db";
import { longDateLabel } from "./clock";
import * as repo from "./clinic.repo";
import { saveChatMessage } from "./chat.repo";
import {
  finishPending, getPending, latestPending, type PendingRow,
} from "./pending.repo";
import { alternativeOptions, checkSlot, reasonMessage, type SessionUser } from "./planner";
import { createNotification, notifyWaitlistTeam } from "./notifications";
import { declinePatientOffer, getPatientOffer, offerNextWaitlistPatient } from "./waitlist";

export type { SessionUser };

const at = (date: string, time: string) => `${longDateLabel(date)} at ${time}`;

class Reject extends Error {
  constructor(public code: ReasonCode) {
    super(code);
  }
}

type Stored =
  | { status: "DONE"; message: string; appointmentId?: string }
  | { status: "REJECTED"; reasonCode: ReasonCode; message: string; options: SlotOption[] };

async function toResult(stored: Stored): Promise<ConfirmResult> {
  if (stored.status === "REJECTED") return stored;
  const appointment = stored.appointmentId ? await repo.getAppointment(stored.appointmentId) : null;
  return { status: "DONE", message: stored.message, ...(appointment ? { appointment } : {}) };
}

/** The pending action's own slot (for rejection messages / alternatives). */
async function slotOf(p: PendingRow) {
  const doctor = await repo.getDoctor(p.payload.doctorId);
  return { doctor, date: p.payload.date ?? p.payload.card.old?.date ?? "", time: p.payload.time ?? p.payload.card.old?.time ?? "" };
}

async function finishRejected(user: SessionUser, p: PendingRow, code: ReasonCode, final: "FAILED" | "EXPIRED"): Promise<ConfirmResult> {
  const { doctor, date, time } = await slotOf(p);
  const options = doctor && code === "SLOT_TAKEN" && date ? await alternativeOptions(doctor, date, time) : [];
  const message = p.payload.lang === "roman_urdu" ? rejection({reasonCode:code,doctor,date,time,options}, "roman_urdu").text : `${reasonMessage(code, doctor, date, time)}${code === "SLOT_TAKEN" ? " Nothing was changed." : ""}`;
  const stored: Stored = { status: "REJECTED", reasonCode: code, message, options };
  const won = await finishPending(p.id, final, stored);
  if (won) await saveChatMessage(user.id, { role: "assistant", text: message, options: options.length ? options : undefined },
    undefined, code === "SLOT_TAKEN" && doctor ? {doctorId:doctor.id,doctorName:doctor.name,date,time,label:at(date,time)} : undefined);
  else {
    const again = await getPending(p.id, user.id);
    if (again?.result) return toResult(again.result as Stored);
  }
  return stored;
}

export async function confirmPending(
  user: SessionUser,
  pendingId: string,
  lang: "en" | "roman_urdu" = "en",
): Promise<ConfirmResult> {
  const first = await getPending(pendingId, user.id);
  if (!first) throw Errors.notFound("Confirmation not found");
  const replay = async (p: PendingRow): Promise<ConfirmResult | null> => {
    if ((p.status === "CONFIRMED" || p.status === "FAILED" || p.status === "EXPIRED") && p.result) {
      return toResult(p.result as Stored);
    }
    if (p.status === "PENDING") return null;
    const message = reasonMessage(p.status === "EXPIRED" ? "EXPIRED" : "NOT_PENDING", null, "", "");
    return { status: "REJECTED", reasonCode: p.status === "EXPIRED" ? "EXPIRED" : "NOT_PENDING", message, options: [] };
  };
  const early = await replay(first);
  if (early) return early;
  if (first.expired) return finishRejected(user, first, "EXPIRED", "EXPIRED");

  try {
    const out = await tx(async (c): Promise<Stored> => {
      const p = await getPending(pendingId, user.id, c, true);
      if (!p) throw Errors.notFound("Confirmation not found");
      if (p.status !== "PENDING") {
        const r = p.result as Stored | null;
        if (r) return r;
        throw new Reject(p.status === "EXPIRED" ? "EXPIRED" : "NOT_PENDING");
      }
      if (p.expired) throw new Reject("EXPIRED");
      const { doctorId, date, time } = p.payload;
      const doctor = await repo.getDoctor(doctorId, c);
      if (!doctor) throw Errors.badRequest("Unknown doctor");
      let message: string;
      let appointmentId: string;

      if (p.kind === "BOOK") {
        if (p.payload.waitlistOfferId) {
          const offer = await getPatientOffer(user.id, p.payload.waitlistOfferId, c, true);
          if (!offer || offer.status !== "OFFERED" || new Date(offer.expires_at).getTime() <= Date.now() ||
            offer.doctor_id !== doctor.id || offer.appt_date !== date || offer.appt_time !== time)
            throw new Reject("EXPIRED");
        }
        await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`${doctor.id}:${date}:${time}`]);
        const code = await checkSlot(user.id, doctor, date!, time!, undefined, c, p.payload.waitlistOfferId);
        if (code) throw new Reject(code);
        const { rows } = await c.query<{ id: string }>(
          `INSERT INTO appointments (doctor_id, patient_id, appt_date, appt_time, reason, booked_for)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [doctor.id, user.id, date, time, p.payload.reason ?? null, p.payload.bookedFor ?? null],
        );
        appointmentId = rows[0].id;
        if (p.payload.waitlistOfferId) {
          await c.query("UPDATE waitlist_offers SET status='ACCEPTED',responded_at=now() WHERE id=$1", [p.payload.waitlistOfferId]);
          await c.query("UPDATE waitlist SET status='FULFILLED',updated_at=now() WHERE id=(SELECT waitlist_id FROM waitlist_offers WHERE id=$1)", [p.payload.waitlistOfferId]);
          await createNotification(c, {
            userId: user.id, kind: "WAITLIST_OFFER_ACCEPTED", title: "Waitlist opening booked",
            message: `Your appointment with ${doctor.name} on ${longDateLabel(date!)} at ${time} is confirmed.`, href: "/chat", entityId: p.payload.waitlistOfferId,
          });
          await notifyWaitlistTeam(c, {
            doctorId: doctor.id, kind: "WAITLIST_OFFER_ACTIVITY", title: "Waitlist offer accepted",
            message: `A patient booked the reserved ${doctor.name} opening on ${longDateLabel(date!)} at ${time}.`, entityId: p.payload.waitlistOfferId,
          });
        }
        await repo.insertChangeLog(c, {
          appointmentId, action: "CREATED", newDate: date, newTime: time, byUserId: user.id, byRole: user.role,
        });
        message =
          lang === "roman_urdu"
            ? `Book ho gayi: ${doctor.name} ke saath ${longDateLabel(date!)} ko ${time!} baje.`
            : `Booked: ${doctor.name} on ${at(date!, time!)}.`;
      } else {
        const appt = await repo.getAppointment(p.payload.appointmentId ?? "", c, true);
        if (!appt || appt.patientId !== user.id || appt.status !== "BOOKED") throw new Reject("NO_APPOINTMENT");
        appointmentId = appt.id;
        if (p.kind === "RESCHEDULE") {
          if (appt.date === date && appt.time === time) throw new Reject("NOTHING_TO_CHANGE");
          await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`${doctor.id}:${date}:${time}`]);
          const code = await checkSlot(user.id, doctor, date!, time!, appt.id, c);
          if (code) throw new Reject(code);
          await c.query("UPDATE appointments SET appt_date = $2, appt_time = $3, updated_at = now() WHERE id = $1", [appt.id, date, time]);
          await offerNextWaitlistPatient(c, appt.doctorId, appt.date, appt.time);
          await repo.insertChangeLog(c, {
            appointmentId, action: "RESCHEDULED", oldDate: appt.date, oldTime: appt.time, newDate: date, newTime: time,
            byUserId: user.id, byRole: user.role,
          });
          message =
            lang === "roman_urdu"
              ? `Ho gaya. Aap ki ${doctor.name} ke saath appointment ${longDateLabel(appt.date)} ko ${appt.time} baje se ${longDateLabel(date!)} ko ${time!} baje par shift ho gayi hai.`
              : `Done. Your appointment with ${doctor.name} has moved from ${at(appt.date, appt.time)} to ${at(date!, time!)}.`;
        } else {
          await c.query("UPDATE appointments SET status = 'CANCELLED', updated_at = now() WHERE id = $1", [appt.id]);
          await offerNextWaitlistPatient(c, appt.doctorId, appt.date, appt.time);
          await repo.insertChangeLog(c, {
            appointmentId, action: "CANCELLED", oldDate: appt.date, oldTime: appt.time, byUserId: user.id, byRole: user.role,
          });
          message =
            lang === "roman_urdu"
              ? `Aap ki ${doctor.name} ke saath ${longDateLabel(appt.date)} ko ${appt.time} baje ki appointment cancel ho gayi hai.`
              : `Your appointment with ${doctor.name} on ${at(appt.date, appt.time)} has been cancelled.`;
        }
      }
      if (p.kind !== "CANCEL")
        await c.query("UPDATE waitlist SET status='FULFILLED',updated_at=now() WHERE patient_id=$1 AND doctor_id=$2 AND appt_date=$3 AND appt_time=$4 AND status IN ('ACTIVE','OFFERED')", [user.id,doctorId,date,time]);
      if (p.payload.lang === "roman_urdu") message = confirmedUrdu(p.payload.card);
      const stored: Stored = { status: "DONE", message, appointmentId };
      await finishPending(p.id, "CONFIRMED", stored, c);
      await c.query(
        "INSERT INTO chat_messages (user_id, role, text) VALUES ($1, 'assistant', $2)",
        [user.id, message],
      );
      return stored;
    });
    return toResult(out);
  } catch (e) {
    if (e instanceof Reject) {
      const p = (await getPending(pendingId, user.id)) ?? first;
      return finishRejected(user, p, e.code, e.code === "EXPIRED" ? "EXPIRED" : "FAILED");
    }
    if ((e as { code?: string }).code === "23505") {
      return finishRejected(user, first, "SLOT_TAKEN", "FAILED");
    }
    throw e;
  }
}

export async function declinePending(user: SessionUser, pendingId: string, lang?: "en" | "roman_urdu"): Promise<DeclineResult> {
  const p = await getPending(pendingId, user.id);
  if (!p) throw Errors.notFound("Confirmation not found");
  if (p.status === "CONFIRMED") throw Errors.conflict("This change was already confirmed.");
  const message = declined(lang ?? p.payload.lang ?? "en").text;
  if (p.status === "PENDING") {
    const won = await finishPending(p.id, "DECLINED", { status: "DECLINED", message });
    if (won) {
      if (p.payload.waitlistOfferId) await declinePatientOffer(user.id, p.payload.waitlistOfferId);
      await saveChatMessage(user.id, { role: "assistant", text: message });
    }
  }
  return { status: "DECLINED", message };
}

export async function getPendingForUser(
  userId: string,
): Promise<{ id: string; kind: "BOOK" | "RESCHEDULE" | "CANCEL"; summary: string; card: ConfirmationCard } | null> {
  const p = await latestPending(userId);
  if (!p) return null;
  return { id: p.id, kind: p.kind, summary: p.payload.card.summary, card: { ...p.payload.card, state: "PENDING" } };
}

// ---------- read access (service layer enforces ownership) ----------
export type Viewer = { id: string; role: "RECEPTION" | "PATIENT" | "DOCTOR" };

/** 404 for anything the viewer may not see. */
export async function getAppointmentFor(viewer: Viewer, id: string, opts?: { patientOnlyOwn?: boolean }): Promise<Appointment> {
  const a = await repo.getAppointment(id);
  if (!a) throw Errors.notFound("Appointment not found");
  if (viewer.role === "RECEPTION") return a;
  if (viewer.role === "PATIENT" && a.patientId === viewer.id) return a;
  if (viewer.role === "DOCTOR" && !opts?.patientOnlyOwn) {
    const d = await repo.getDoctorByUserId(viewer.id);
    if (d && d.id === a.doctorId) return a;
  }
  throw Errors.notFound("Appointment not found");
}

export async function listAppointmentsFor(
  viewer: Viewer,
  f: { doctorId?: string; date?: string; status?: "BOOKED" | "CANCELLED" },
): Promise<Appointment[]> {
  if (viewer.role === "RECEPTION") return repo.listAppointments(f);
  if (viewer.role === "PATIENT") return repo.listAppointments({ ...f, patientId: viewer.id });
  const d = await repo.getDoctorByUserId(viewer.id);
  if (!d) return [];
  return repo.listAppointments({ ...f, doctorId: d.id });
}
