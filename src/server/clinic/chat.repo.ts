import "server-only";
import { query } from "../db";
import type { ChatMessage, ConfirmationCard, SlotOption } from "@/shared/schemas/clinic";

type Row = {
  id: string;
  role: "user" | "assistant";
  text: string;
  card: ConfirmationCard | null;
  options: SlotOption[] | null;
  quick_replies: string[] | null;
  kind: ChatMessage["kind"] | null;
  created_at: Date;
  p_status: string | null;
  p_expired: boolean | null;
};

function cardState(status: string | null, expired: boolean | null): ConfirmationCard["state"] {
  switch (status) {
    case "CONFIRMED":
      return "CONFIRMED";
    case "DECLINED":
      return "DECLINED";
    case "FAILED":
      return "FAILED";
    case "EXPIRED":
    case "SUPERSEDED":
      return "EXPIRED";
    default:
      return expired ? "EXPIRED" : "PENDING";
  }
}

function toMessage(r: Row): ChatMessage {
  const m: ChatMessage = {
    id: r.id,
    role: r.role,
    text: r.text,
    createdAt: new Date(r.created_at).toISOString(),
  };
  if (r.card) m.card = { ...r.card, state: cardState(r.p_status, r.p_expired) };
  if (r.options) m.options = r.options;
  if (r.quick_replies) m.quickReplies = r.quick_replies;
  if (r.kind) m.kind = r.kind;
  return m;
}

const SELECT = `SELECT m.id, m.role, m.text, m.card, m.options, m.quick_replies, m.kind, m.created_at,
    p.status AS p_status, (p.expires_at <= now()) AS p_expired
  FROM chat_messages m
  LEFT JOIN pending_actions p
    ON m.card IS NOT NULL
   AND m.card->>'pendingId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND p.id = (m.card->>'pendingId')::uuid`;

export async function saveChatMessage(
  userId: string,
  msg: Omit<ChatMessage, "id" | "createdAt">,
  interpretation?: string[],
  waitSlot?: SlotOption,
): Promise<ChatMessage> {
  const params = [
    userId,
    msg.role,
    msg.text,
    msg.card ? JSON.stringify(msg.card) : null,
    msg.options ? JSON.stringify(msg.options) : null,
    msg.quickReplies ? JSON.stringify(msg.quickReplies) : null,
    msg.kind ?? null,
    interpretation?.length ? interpretation : null,
    waitSlot ? JSON.stringify(waitSlot) : null,
  ];
  if (!msg.card) {
    const [row] = await query<Row>(
      `INSERT INTO chat_messages (user_id, role, text, card, options, quick_replies, kind, interpretation, wait_slot)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, role, text, card, options, quick_replies, kind, created_at,
         NULL::text AS p_status, NULL::boolean AS p_expired`,
      params,
    );
    return toMessage(row);
  }
  const rows = await query<{ id: string }>(
    `INSERT INTO chat_messages (user_id, role, text, card, options, quick_replies, kind, interpretation, wait_slot)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    params,
  );
  const [row] = await query<Row>(`${SELECT} WHERE m.id = $1 AND m.user_id = $2`, [rows[0].id, userId]);
  return toMessage(row);
}

/** Oldest first, newest `limit` messages, own messages only; card.state joined from pending_actions. */
export async function listChatMessages(userId: string, limit = 100): Promise<ChatMessage[]> {
  const rows = await query<Row>(
    `SELECT * FROM (${SELECT} WHERE m.user_id = $1 ORDER BY m.created_at DESC, m.id DESC LIMIT $2) x
     ORDER BY x.created_at, x.id`,
    [userId, Math.min(Math.max(limit, 1), 500)],
  );
  return rows.map(toMessage);
}
