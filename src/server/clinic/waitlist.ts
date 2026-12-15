import "server-only";
import type { PoolClient } from "pg";
import { Errors } from "../http";
import { pool, query, tx } from "../db";
import { clinicNowTime, clinicToday, slotLabel } from "./clock";
import { createNotification, notifyWaitlistTeam } from "./notifications";
import type { SlotOption } from "@/shared/schemas/clinic";

type Exec = Pick<PoolClient, "query">;
export type WaitlistEntry = SlotOption & {
  id: string;
  status: "ACTIVE" | "OFFERED" | "FULFILLED" | "CANCELLED" | "EXPIRED";
  createdAt: string;
  offerId?: string;
  offerExpiresAt?: string;
};
export type WaitlistOffer = SlotOption & {
  id: string;
  waitlistId: string;
  expiresAt: string;
  createdAt: string;
};
const slot = (date: string, time: string) => `${date} ${time}`;

/** Atomically creates one expiring offer for the oldest eligible patient. */
export async function offerNextWaitlistPatient(
  ex: Exec,
  doctorId: string,
  date: string,
  time: string,
) {
  if (date < clinicToday() || (date === clinicToday() && time <= clinicNowTime())) return null;
  const lockKey = `${doctorId}:${date}:${time}`;
  await ex.query("SELECT pg_advisory_xact_lock(hashtext($1))", [lockKey]);
  const { rows: occupied } = await ex.query(
    `SELECT 1 FROM appointments WHERE doctor_id=$1 AND appt_date=$2 AND appt_time=$3 AND status='BOOKED'`,
    [doctorId, date, time],
  );
  if (occupied.length) return null;
  const { rows: held } = await ex.query(
    `SELECT 1 FROM waitlist_offers WHERE doctor_id=$1 AND appt_date=$2 AND appt_time=$3
       AND status='OFFERED' AND expires_at > now() LIMIT 1`,
    [doctorId, date, time],
  );
  if (held.length) return null;

  for (;;) {
    const { rows } = await ex.query<{ id: string; patient_id: string; doctor_name: string; name: string }>(
      `SELECT w.id, w.patient_id, d.name AS doctor_name, u.name
       FROM waitlist w JOIN doctors d ON d.id=w.doctor_id JOIN users u ON u.id=w.patient_id
       WHERE w.doctor_id=$1 AND w.appt_date=$2 AND w.appt_time=$3 AND w.status='ACTIVE'
         AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id=w.patient_id
           AND a.appt_date=w.appt_date AND a.appt_time=w.appt_time AND a.status='BOOKED')
       ORDER BY w.created_at, w.id LIMIT 1 FOR UPDATE OF w SKIP LOCKED`,
      [doctorId, date, time],
    );
    const candidate = rows[0];
    if (!candidate) return null;
    const { rows: created } = await ex.query<{ id: string; expires_at: string }>(
      `INSERT INTO waitlist_offers(waitlist_id, patient_id, doctor_id, appt_date, appt_time, expires_at)
       VALUES ($1,$2,$3,$4,$5,now()+interval '10 minutes') RETURNING id, expires_at`,
      [candidate.id, candidate.patient_id, doctorId, date, time],
    );
    await ex.query("UPDATE waitlist SET status='OFFERED', updated_at=now() WHERE id=$1", [candidate.id]);
    const offer = created[0];
    const label = slotLabel(date, time);
    await createNotification(ex, {
      userId: candidate.patient_id,
      kind: "WAITLIST_OFFERED",
      title: "A waitlist opening is reserved for you",
      message: `${candidate.doctor_name} has an opening on ${label}. It is held for you for 10 minutes; review and confirm the booking before it expires.`,
      href: "/chat",
      entityId: offer.id,
    });
    await notifyWaitlistTeam(ex, {
      doctorId,
      kind: "WAITLIST_OFFER_ACTIVITY",
      title: "Waitlist offer sent",
      message: `A reserved opening was offered to ${candidate.name} for ${label}.`,
      entityId: offer.id,
    });
    return { id: offer.id, waitlistId: candidate.id, patientId: candidate.patient_id, expiresAt: offer.expires_at };
  }
}

/** Expiry is enforced on reads and mutations, so no scheduler or external messaging service is needed. */
export async function processExpiredWaitlistOffers() {
  await tx(async (c) => {
    const { rows } = await c.query<{ id: string; waitlist_id: string; patient_id: string; doctor_id: string; appt_date: string; appt_time: string; doctor_name: string }>(
      `SELECT o.id, o.waitlist_id, o.patient_id, o.doctor_id, o.appt_date, to_char(o.appt_time,'HH24:MI') AS appt_time, d.name AS doctor_name
       FROM waitlist_offers o JOIN doctors d ON d.id=o.doctor_id
       WHERE o.status='OFFERED' AND o.expires_at<=now()
       ORDER BY o.expires_at LIMIT 50 FOR UPDATE OF o SKIP LOCKED`,
    );
    const opened = new Map<string, { doctorId: string; date: string; time: string }>();
    for (const o of rows) {
      const { rowCount } = await c.query(
        "UPDATE waitlist_offers SET status='EXPIRED', responded_at=now() WHERE id=$1 AND status='OFFERED'",
        [o.id],
      );
      if (!rowCount) continue;
      await c.query("UPDATE waitlist SET status='ACTIVE', updated_at=now() WHERE id=$1 AND status='OFFERED'", [o.waitlist_id]);
      await createNotification(c, {
        userId: o.patient_id,
        kind: "WAITLIST_OFFER_EXPIRED",
        title: "Waitlist offer expired",
        message: `The reserved ${o.doctor_name} opening on ${slotLabel(o.appt_date, o.appt_time)} expired. Your request remains active for another opening.`,
        href: "/chat",
        entityId: o.id,
      });
      await notifyWaitlistTeam(c, {
        doctorId: o.doctor_id, kind: "WAITLIST_OFFER_ACTIVITY", title: "Waitlist offer expired",
        message: `A reserved opening for ${slotLabel(o.appt_date, o.appt_time)} expired and moved to the next eligible patient.`, entityId: o.id,
      });
      const key = slot(o.appt_date, o.appt_time);
      opened.set(key, { doctorId: o.doctor_id, date: o.appt_date, time: o.appt_time });
    }
    for (const s of opened.values()) await offerNextWaitlistPatient(c, s.doctorId, s.date, s.time);
  });
}

export async function listPatientWaitlist(patientId: string): Promise<WaitlistEntry[]> {
  await processExpiredWaitlistOffers();
  const rows = await query<{
    id: string; doctorId: string; doctorName: string; date: string; time: string; status: WaitlistEntry["status"];
    createdAt: string; offerId: string | null; offerExpiresAt: string | null;
  }>(
    `SELECT w.id, w.doctor_id AS "doctorId", d.name AS "doctorName", w.appt_date AS date,
       to_char(w.appt_time,'HH24:MI') AS time, w.status, w.created_at AS "createdAt",
       o.id AS "offerId", o.expires_at AS "offerExpiresAt"
     FROM waitlist w JOIN doctors d ON d.id=w.doctor_id
     LEFT JOIN LATERAL (SELECT id, expires_at FROM waitlist_offers
       WHERE waitlist_id=w.id AND status='OFFERED' AND expires_at>now()
       ORDER BY created_at DESC LIMIT 1) o ON true
     WHERE w.patient_id=$1 AND w.status IN ('ACTIVE','OFFERED')
     ORDER BY w.created_at`,
    [patientId],
  );
  return rows.map(({ offerId, offerExpiresAt, ...r }) => ({
    ...r,
    label: slotLabel(r.date, r.time),
    ...(offerId && offerExpiresAt ? { offerId, offerExpiresAt } : {}),
  }));
}

export async function listPatientOffers(patientId: string): Promise<WaitlistOffer[]> {
  await processExpiredWaitlistOffers();
  const rows = await query<Omit<WaitlistOffer, "label"> & { doctorName: string; date: string; time: string }>(
    `SELECT o.id, o.waitlist_id AS "waitlistId", o.expires_at AS "expiresAt", o.created_at AS "createdAt",
       d.name AS "doctorName", o.doctor_id AS "doctorId", o.appt_date AS date,
       to_char(o.appt_time,'HH24:MI') AS time
     FROM waitlist_offers o JOIN doctors d ON d.id=o.doctor_id
     WHERE o.patient_id=$1 AND o.status='OFFERED' AND o.expires_at>now()
     ORDER BY o.expires_at`,
    [patientId],
  );
  return rows.map((r) => ({ ...r, label: slotLabel(r.date, r.time) }));
}

export async function joinWaitlist(patientId: string, doctorId: string, date: string, time: string) {
  await processExpiredWaitlistOffers();
  return tx(async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`${doctorId}:${date}:${time}`]);
    const { rows: eligibility } = await c.query(
      `SELECT 1 FROM appointments WHERE doctor_id=$1 AND appt_date=$2 AND appt_time=$3
        AND status='BOOKED' AND patient_id<>$4`,
      [doctorId, date, time, patientId],
    );
    if (!eligibility.length) throw Errors.conflict("This slot is no longer booked. Refresh availability.");
    const { rows } = await c.query<{ id: string }>(
      `INSERT INTO waitlist(patient_id,doctor_id,appt_date,appt_time)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (patient_id,doctor_id,appt_date,appt_time) WHERE status IN ('ACTIVE','OFFERED') DO NOTHING
       RETURNING id`,
      [patientId, doctorId, date, time],
    );
    if (!rows[0]) throw Errors.conflict("You already have an active request for this slot.");
    const { rows: details } = await c.query<{ doctor_name: string; doctor_user_id: string | null }>(
      "SELECT name AS doctor_name,user_id AS doctor_user_id FROM doctors WHERE id=$1", [doctorId],
    );
    const doctorName = details[0]?.doctor_name ?? "the doctor";
    await createNotification(c, {
      userId: patientId, kind: "WAITLIST_JOINED", title: "Waitlist request added",
      message: `You are in the queue for ${doctorName} on ${slotLabel(date, time)}. We’ll notify you here if it opens.`,
      entityId: rows[0].id,
    });
    await notifyWaitlistTeam(c, {
      doctorId, kind: "WAITLIST_NEW_REQUEST", title: "New waitlist request",
      message: `A patient joined the queue for ${doctorName} on ${slotLabel(date, time)}.`, entityId: rows[0].id,
    });
    return { ok: true };
  });
}

export async function leaveWaitlist(patientId: string, doctorId: string, date: string, time: string) {
  return tx(async (c) => {
    const { rows } = await c.query<{ id: string; status: string }>(
      `UPDATE waitlist SET status='CANCELLED',updated_at=now()
       WHERE patient_id=$1 AND doctor_id=$2 AND appt_date=$3 AND appt_time=$4 AND status IN ('ACTIVE','OFFERED')
       RETURNING id,status`, [patientId, doctorId, date, time],
    );
    if (!rows[0]) return { ok: true };
    const { rows: offers } = await c.query<{ id: string }>(
      `UPDATE waitlist_offers SET status='REVOKED',responded_at=now()
       WHERE waitlist_id=$1 AND status='OFFERED' RETURNING id`, [rows[0].id],
    );
    await createNotification(c, {
      userId: patientId, kind: "WAITLIST_REQUEST_REMOVED", title: "Waitlist request removed",
      message: `Your request for ${slotLabel(date, time)} has been removed.`, entityId: rows[0].id,
    });
    if (offers[0]) await offerNextWaitlistPatient(c, doctorId, date, time);
    return { ok: true };
  });
}

export async function getPatientOffer(patientId: string, offerId: string, ex?: Exec, lock = false) {
  const { rows } = await (ex ?? pool()).query<{
    id: string; waitlist_id: string; doctor_id: string; appt_date: string; appt_time: string; expires_at: Date; status: string;
  }>(
    `SELECT id,waitlist_id,doctor_id,appt_date,to_char(appt_time,'HH24:MI') AS appt_time,expires_at,status
     FROM waitlist_offers WHERE id=$1 AND patient_id=$2${lock ? " FOR UPDATE" : ""}`,
    [offerId, patientId],
  );
  return rows[0] ?? null;
}

export async function declinePatientOffer(patientId: string, offerId: string) {
  await processExpiredWaitlistOffers();
  return tx(async (c) => {
    const { rows } = await c.query<{
      id: string; waitlist_id: string; doctor_id: string; appt_date: string; appt_time: string; status: string;
    }>(
      `SELECT id,waitlist_id,doctor_id,appt_date,to_char(appt_time,'HH24:MI') AS appt_time,status
       FROM waitlist_offers WHERE id=$1 AND patient_id=$2 FOR UPDATE`, [offerId, patientId],
    );
    const o = rows[0];
    if (!o || o.status !== "OFFERED") throw Errors.conflict("This waitlist offer is no longer active.");
    await c.query("UPDATE waitlist_offers SET status='DECLINED',responded_at=now() WHERE id=$1", [offerId]);
    await c.query("UPDATE waitlist SET status='ACTIVE',updated_at=now() WHERE id=$1 AND status='OFFERED'", [o.waitlist_id]);
    await createNotification(c, {
      userId: patientId, kind: "WAITLIST_OFFER_DECLINED", title: "Offer declined",
      message: "Your waitlist request remains active. We’ll notify you here if another opening becomes available.", entityId: offerId,
    });
    await notifyWaitlistTeam(c, {
      doctorId: o.doctor_id, kind: "WAITLIST_OFFER_ACTIVITY", title: "Waitlist offer declined",
      message: `A patient declined the opening on ${slotLabel(o.appt_date, o.appt_time)}. The next eligible request was offered the slot.`, entityId: offerId,
    });
    await offerNextWaitlistPatient(c, o.doctor_id, o.appt_date, o.appt_time);
    return { ok: true };
  });
}

export async function listManagedWaitlist(user: { id: string; role: "RECEPTION" | "DOCTOR" }) {
  await processExpiredWaitlistOffers();
  const rows = await query<{
    id: string; patientId: string; patientName: string; doctorId: string; doctorName: string;
    date: string; time: string; status: WaitlistEntry["status"]; createdAt: string;
    offerId: string | null; offerExpiresAt: string | null;
    queuePosition: number;
  }>(
    `SELECT w.id,w.patient_id AS "patientId",u.name AS "patientName",w.doctor_id AS "doctorId",d.name AS "doctorName",
       w.appt_date AS date,to_char(w.appt_time,'HH24:MI') AS time,w.status,w.created_at AS "createdAt",
       o.id AS "offerId",o.expires_at AS "offerExpiresAt",
       CASE WHEN w.status='OFFERED' THEN 0 ELSE 1 + (SELECT count(*)::int FROM waitlist older
         WHERE older.doctor_id=w.doctor_id AND older.appt_date=w.appt_date AND older.appt_time=w.appt_time
           AND older.status='ACTIVE' AND (older.created_at,older.id)<(w.created_at,w.id)) END AS "queuePosition"
     FROM waitlist w JOIN users u ON u.id=w.patient_id JOIN doctors d ON d.id=w.doctor_id
     LEFT JOIN LATERAL (SELECT id,expires_at FROM waitlist_offers WHERE waitlist_id=w.id AND status='OFFERED' AND expires_at>now() ORDER BY created_at DESC LIMIT 1) o ON true
     WHERE w.status IN ('ACTIVE','OFFERED') AND ($1::boolean OR d.user_id=$2)
     ORDER BY w.appt_date,w.appt_time,w.created_at`,
    [user.role === "RECEPTION", user.id],
  );
  return rows.map((r) => ({ ...r, label: slotLabel(r.date, r.time) }));
}

export async function manageWaitlist(input: {
  actor: { id: string; role: "RECEPTION" | "DOCTOR" };
  action: "REMOVE" | "OFFER_NEXT";
  entryId?: string;
  doctorId?: string;
  date?: string;
  time?: string;
}) {
  if (input.actor.role === "DOCTOR" && input.action === "REMOVE") {
    // Doctors may remove only requests for their own schedule; reception handles patient service actions.
  }
  return tx(async (c) => {
    if (input.action === "REMOVE") {
      const { rows } = await c.query<{ doctor_id: string; appt_date: string; appt_time: string; patient_id: string; offer_id: string | null }>(
        `UPDATE waitlist w SET status='CANCELLED',updated_at=now()
         WHERE w.id=$1 AND w.status IN ('ACTIVE','OFFERED')
           AND ($2::boolean OR EXISTS(SELECT 1 FROM doctors d WHERE d.id=w.doctor_id AND d.user_id=$3))
         RETURNING w.doctor_id,w.appt_date,to_char(w.appt_time,'HH24:MI') AS appt_time,w.patient_id,
           (SELECT o.id FROM waitlist_offers o WHERE o.waitlist_id=w.id AND o.status='OFFERED' LIMIT 1) AS offer_id`,
        [input.entryId, input.actor.role === "RECEPTION", input.actor.id],
      );
      const e = rows[0];
      if (!e) throw Errors.notFound("Waitlist request not found");
      if (e.offer_id) {
        await c.query("UPDATE waitlist_offers SET status='REVOKED',responded_at=now() WHERE id=$1", [e.offer_id]);
        await offerNextWaitlistPatient(c, e.doctor_id, e.appt_date, e.appt_time);
      }
      await createNotification(c, { userId: e.patient_id, kind: "WAITLIST_REQUEST_REMOVED", title: "Waitlist request closed", message: "The clinic has closed your waitlist request. Contact reception if you still need this appointment.", entityId: input.entryId });
      return { ok: true };
    }
    if (!input.doctorId || !input.date || !input.time) throw Errors.badRequest("Choose a doctor and slot.");
    if (input.actor.role === "DOCTOR") {
      const { rows } = await c.query("SELECT 1 FROM doctors WHERE id=$1 AND user_id=$2", [input.doctorId, input.actor.id]);
      if (!rows.length) throw Errors.forbidden();
    }
    const offer = await offerNextWaitlistPatient(c, input.doctorId, input.date, input.time);
    if (!offer) throw Errors.conflict("No eligible patient is waiting for this available slot.");
    return { ok: true, offerId: offer.id };
  });
}

export function waitlistLabel(date: string, time: string) { return slotLabel(date, time); }
export function slotKey(date: string, time: string) { return slot(date, time); }
