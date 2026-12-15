import "server-only";
import type { Exec } from "./clinic.repo";
import { query } from "../db";

type Notice = {
  userId: string;
  kind: string;
  title: string;
  message: string;
  href?: string;
  entityId?: string;
};

export async function createNotification(ex: Exec, n: Notice) {
  await ex.query(
    `INSERT INTO notifications(user_id, kind, title, message, href, entity_id)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [n.userId, n.kind, n.title, n.message, n.href ?? "/chat", n.entityId ?? null],
  );
}

export async function listNotifications(userId: string) {
  return query<{
    id: string; kind: string; title: string; message: string; href: string;
    entityId: string | null; createdAt: string; readAt: string | null;
  }>(
    `SELECT id, kind, title, message, href, entity_id AS "entityId",
       created_at AS "createdAt", read_at AS "readAt"
     FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 40`,
    [userId],
  );
}

export async function markNotificationsRead(userId: string, id?: string) {
  await query(
    id
      ? "UPDATE notifications SET read_at=now() WHERE user_id=$1 AND id=$2 AND read_at IS NULL"
      : "UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL",
    id ? [userId, id] : [userId],
  );
}

export async function notificationBadge(userId: string) {
  const [row] = await query<{ count: number }>(
    "SELECT count(*)::int AS count FROM notifications WHERE user_id=$1 AND read_at IS NULL",
    [userId],
  );
  return row?.count ?? 0;
}

export async function notifyWaitlistTeam(
  ex: Exec,
  input: { doctorId: string; kind: string; title: string; message: string; entityId: string },
) {
  const { rows } = await ex.query<{ id: string; role: string }>(
    `SELECT u.id,u.role FROM users u WHERE u.role='RECEPTION'
     UNION SELECT d.user_id AS id,'DOCTOR' AS role FROM doctors d WHERE d.id=$1 AND d.user_id IS NOT NULL`,
    [input.doctorId],
  );
  for (const row of rows)
    await createNotification(ex, {
      userId: row.id, kind: input.kind, title: input.title, message: input.message,
      href: row.role === "DOCTOR" ? "/schedule" : "/reception", entityId: input.entityId,
    });
}

