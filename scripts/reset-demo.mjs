import { connect } from "./_db.mjs";
import { resetDemoData } from "./_demo.mjs";

const client = connect();
await client.connect();
try {
  const t = Date.now();
  await resetDemoData(client);
  console.log(`demo data reset in ${Date.now() - t} ms (3 seed appointments restored)`);
} finally {
  await client.end();
}
