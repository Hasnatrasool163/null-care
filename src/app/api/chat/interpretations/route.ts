import { authedRoute } from "@/server/http";
import { query } from "@/server/db";

export const GET = authedRoute(
  {},
  async ({ user }) => {
    const rows = await query<{
      id: string;
      interpretation: string[] | null;
      wait_slot: unknown;
    }>(
      `SELECT id, interpretation, wait_slot FROM chat_messages
     WHERE user_id=$1 AND (interpretation IS NOT NULL OR wait_slot IS NOT NULL) ORDER BY created_at DESC LIMIT 100`,
      [user.id],
    );
    return Object.fromEntries(
      rows.map((r) => [r.id, { chips: r.interpretation, slot: r.wait_slot }]),
    );
  },
  ["PATIENT"],
);
