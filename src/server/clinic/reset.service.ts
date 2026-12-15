import "server-only";
import { pool } from "../db";
// Shared with `npm run db:reset-demo` (scripts/reset-demo.mjs): one source of truth for the seed.
import { resetDemoData as resetWithClient } from "../../../scripts/_demo.mjs";

/** Deletes clinic rows (appointments, change log, chat, pending, waitlist) and restores the seed. One transaction. */
export async function resetDemoData(): Promise<void> {
  const c = await pool().connect();
  try {
    await resetWithClient(c);
  } finally {
    c.release();
  }
}
