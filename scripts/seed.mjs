// Idempotent: upserts the demo accounts + doctors. Appointments are restored by db:reset-demo.
import { connect } from "./_db.mjs";
import { upsertUsersAndDoctors } from "./_demo.mjs";

const client = connect();
await client.connect();
try {
  await client.query("BEGIN");
  await upsertUsersAndDoctors(client);
  const { rows } = await client.query("SELECT count(*)::int AS n FROM appointments");
  await client.query("COMMIT");
  if (rows[0].n === 0) console.log("No appointments yet: run `npm run db:reset-demo` for the 3 seed appointments.");
  console.log("seed ok: 8 demo accounts, 3 doctors");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
