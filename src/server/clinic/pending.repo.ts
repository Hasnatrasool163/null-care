import "server-only";
import { randomUUID } from "node:crypto";
import { pool } from "../db";
import type { ConfirmationCard } from "@/shared/schemas/clinic";
import type { Exec } from "./clinic.repo";

export const PENDING_MINUTES = 15;

export type PendingPayload = {
  appointmentId?: string;
  doctorId: string;
  date?: string;
  time?: string;
  reason?: string | null;
  bookedFor?: string | null;
  card: ConfirmationCard;
};
export type PendingStatus = "PENDING" | "CONFIRMED" | "DECLINED" | "EXPIRED" | "FAILED" | "SUPERSEDED";
export type PendingRow = {
  id: string;
  userId: string;
  kind: "BOOK" | "RESCHEDULE" | "CANCEL";
  payload: PendingPayload;
  status: PendingStatus;
  result: unknown;
  expired: boolean;
};

type Raw = {
  id: string; user_id: string; kind: PendingRow["kind"]; payload: PendingPayload;
  status: PendingStatus; result: unknown; expired: boolean;
};
const COLS = "id, user_id, kind, payload, status, result, (expires_at <= now()) AS expired";
const toRow = (r: Raw): PendingRow => ({
  id: r.id, userId: r.user_id, kind: r.kind, payload: r.payload, status: r.status,
  result: r.result, expired: r.expired,
});

/** Supersedes the user's older PENDING actions and inserts the new one (15 min expiry). */
export async function createPending(input: {
  userId: string;
  kind: PendingRow["kind"];
  payload: Omit<PendingPayload, "card">;
  buildCard: (pendingId: string, expiresAt: string) => ConfirmationCard;
}): Promise<ConfirmationCard> {
  const id = randomUUID();
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    await c.query(
      "UPDATE pending_actions SET status = 'SUPERSEDED' WHERE user_id = $1 AND status = 'PENDING'",
      [input.userId],
    );
    const { rows } = await c.query<{ expires_at: Date }>(
      `INSERT INTO pending_actions (id, user_id, kind, payload, expires_at)
       VALUES ($1, $2, $3, '{}'::jsonb, now() + ($4 || ' minutes')::interval) RETURNING expires_at`,
      [id, input.userId, input.kind, String(PENDING_MINUTES)],
    );
    const card = input.buildCard(id, new Date(rows[0].expires_at).toISOString());
    await c.query("UPDATE pending_actions SET payload = $2 WHERE id = $1", [
      id,
      JSON.stringify({ ...input.payload, card }),
    ]);
    await c.query("COMMIT");
    return card;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

export async function getPending(id: string, userId: string, ex?: Exec, lock = false): Promise<PendingRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { rows } = await (ex ?? pool()).query<Raw>(
    `SELECT ${COLS} FROM pending_actions WHERE id = $1 AND user_id = $2${lock ? " FOR UPDATE" : ""}`,
    [id, userId],
  );
  return rows[0] ? toRow(rows[0]) : null;
}

export async function latestPending(userId: string): Promise<PendingRow | null> {
  const { rows } = await pool().query<Raw>(
    `SELECT ${COLS} FROM pending_actions WHERE user_id = $1 AND status = 'PENDING' AND expires_at > now()
     ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  return rows[0] ? toRow(rows[0]) : null;
}

/** Moves a PENDING row to a final status. Returns true only for the caller that made the change. */
export async function finishPending(
  id: string,
  status: Exclude<PendingStatus, "PENDING">,
  result: unknown,
  ex?: Exec,
): Promise<boolean> {
  const { rowCount } = await (ex ?? pool()).query(
    "UPDATE pending_actions SET status = $2, result = $3 WHERE id = $1 AND status = 'PENDING'",
    [id, status, result === undefined ? null : JSON.stringify(result)],
  );
  return (rowCount ?? 0) > 0;
}
