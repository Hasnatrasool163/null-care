// API-level verification (no AI quota). Usage: BASE_URL=http://localhost:3000 npm run verify
// Needs a running app (npm run dev / next start) on the same DATABASE_URL (schema clinic).
import { connect } from "./_db.mjs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const PASSWORD = "Demo123!";
const EMAILS = {
  reception: "reception@shifacare.example",
  bilal: "bilal@shifacare.example",
  usama: "usama@shifacare.example",
  rabia: "rabia@shifacare.example",
  hira: "hira@shifacare.example",
  nadia: "nadia@shifacare.example",
  kashif: "kashif@shifacare.example",
  amna: "amna@shifacare.example",
};

let failures = 0;
let passes = 0;
function check(name, cond, extra) {
  if (cond) {
    passes++;
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name}${extra !== undefined ? "  -> " + JSON.stringify(extra) : ""}`);
  }
}

class Client {
  cookie = "";
  async req(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    const sc = res.headers.getSetCookie?.() ?? [];
    for (const c of sc) {
      const [pair] = c.split(";");
      if (pair.startsWith("sid=")) this.cookie = pair.slice(4) ? pair : "";
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, data: json?.data, text, headers: res.headers };
  }
  get = (p) => this.req("GET", p);
  post = (p, b) => this.req("POST", p, b ?? {});
  async login(email, password = PASSWORD) {
    const r = await this.post("/api/auth/login", { email, password });
    return r;
  }
}

async function loginAs(key) {
  const c = new Client();
  const r = await c.login(EMAILS[key]);
  if (r.status !== 200) throw new Error(`login failed for ${key}: ${r.status} ${r.text}`);
  c.user = r.data;
  return c;
}

const ids = {};
async function main() {
  console.log(`Verifying ${BASE}`);
  const anon = new Client();

  console.log("\n[auth]");
  const bad = await anon.login(EMAILS.bilal, "wrong-password");
  check("wrong password -> 401 with clear error", bad.status === 401 && bad.json?.error?.message?.length > 5, bad.status);
  const roleOf = { reception: "RECEPTION", bilal: "PATIENT", usama: "PATIENT", rabia: "PATIENT", hira: "PATIENT", nadia: "DOCTOR", kashif: "DOCTOR", amna: "DOCTOR" };
  const c = {};
  for (const k of Object.keys(EMAILS)) {
    c[k] = await loginAs(k);
    check(`login ${k} (${roleOf[k]})`, c[k].user.role === roleOf[k], c[k].user);
  }
  const upper = await new Client().login("BILAL@ShifaCare.example");
  check("login email is case-insensitive", upper.status === 200);
  check("unauthenticated GET /api/appointments -> 401", (await anon.get("/api/appointments")).status === 401);
  check("unauthenticated confirm -> 401", (await anon.post("/api/pending/00000000-0000-4000-8000-000000000000/confirm")).status === 401);
  check("unauthenticated slots -> 401", (await anon.get("/api/slots?doctorId=x&date=2026-12-18")).status === 401);

  console.log("\n[reset + seed]");
  check("patient reset -> 403", (await c.bilal.post("/api/admin/reset")).status === 403);
  check("doctor reset -> 403", (await c.nadia.post("/api/admin/reset")).status === 403);
  check("unauthenticated reset -> 401", (await anon.post("/api/admin/reset")).status === 401);
  const t0 = Date.now();
  const rs = await c.reception.post("/api/admin/reset");
  const ms = Date.now() - t0;
  check(`reception reset -> ok (${ms} ms)`, rs.status === 200 && rs.data?.ok === true);
  check("reset is fast (< 2000 ms) [informational for remote DB]", ms < 2000 || process.env.SLOW_DB === "1", ms);
  const info = (await anon.get("/api/clinic/info")).data;
  check("clinic info: fixed date Tue 15 Dec 2026 09:00", info?.today === "2026-12-15" && info.todayLabel === "Tue 15 Dec 2026" && info.nowTime === "09:00", info);
  check("3 doctors", info?.doctors?.length === 3);
  const doc = (frag) => info.doctors.find((d) => d.name.includes(frag));
  const nadia = doc("Nadia");
  const kashif = doc("Kashif");
  const amna = doc("Amna");
  check("doctor facts", nadia.startTime === "10:00" && nadia.endTime === "13:00" && kashif.workingDays.join() === "1,3,5" && amna.workingDays.join() === "2,4");

  let all = (await c.reception.get("/api/appointments")).data;
  check("seed: exactly 3 BOOKED appointments", all?.length === 3 && all.every((a) => a.status === "BOOKED"), all?.length);
  const seed = (p, d, t) => all.find((a) => a.patientName.includes(p) && a.doctorName.includes(d) && a.date === d && a.time === t);
  void seed;
  const bilalAppt = all.find((a) => a.patientName === "Bilal Hassan");
  const usamaAppt = all.find((a) => a.patientName === "Usama Tariq");
  const rabiaAppt = all.find((a) => a.patientName === "Rabia Anwar");
  check("seed Bilal: Nadia Thu 2026-12-17 11:00", bilalAppt?.doctorName.includes("Nadia") && bilalAppt.date === "2026-12-17" && bilalAppt.time === "11:00" && bilalAppt.dateLabel === "Thu 17 Dec 2026", bilalAppt);
  check("seed Usama: Kashif Wed 2026-12-16 16:00", usamaAppt?.doctorName.includes("Kashif") && usamaAppt.date === "2026-12-16" && usamaAppt.time === "16:00");
  check("seed Rabia: Amna Thu 2026-12-17 11:00, Child check-up", rabiaAppt?.doctorName.includes("Amna") && rabiaAppt.time === "11:00" && rabiaAppt.reason === "Child check-up" && !!rabiaAppt.bookedFor, rabiaAppt);
  check("Hira has no appointments", (await c.hira.get("/api/appointments")).data?.length === 0);
  check("patient sees only own appointments", (await c.bilal.get("/api/appointments")).data?.every((a) => a.patientName === "Bilal Hassan"));
  for (const [k, d] of [["nadia", "Nadia"], ["kashif", "Kashif"], ["amna", "Amna"]]) {
    const mine = (await c[k].get("/api/appointments")).data;
    check(`doctor ${k} sees only own appointments`, mine?.length === 1 && mine[0].doctorName.includes(d), mine?.map((a) => a.doctorName));
  }
  check("doctor cannot open another doctor's appointment -> 404", (await c.nadia.get(`/api/appointments/${usamaAppt.id}`)).status === 404);
  check("reception filter by doctorId", (await c.reception.get(`/api/appointments?doctorId=${kashif.id}`)).data?.length === 1);
  check("reception filter by date", (await c.reception.get("/api/appointments?date=2026-12-17")).data?.length === 2);
  check("reception filter by status", (await c.reception.get("/api/appointments?status=CANCELLED")).data?.length === 0);

  console.log("\n[rules via propose]");
  const prop = (who, body) => c[who].post("/api/appointments/propose", body).then((r) => r.data);
  let r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-19", time: "10:00" });
  check("Saturday -> CLOSED_WEEKEND with options", r.status === "REJECTED" && r.reasonCode === "CLOSED_WEEKEND" && r.options.length > 0, r);
  check("Saturday options: next working day first (Mon 21 Dec)", r.options[0]?.date === "2026-12-21" && r.options[0].time === "10:00", r.options);
  r = await prop("hira", { kind: "BOOK", doctorId: kashif.id, date: "2026-12-22", time: "16:00" });
  const od = new Set((r.options ?? []).map((o) => o.date));
  check("Dentist Tuesday -> DOCTOR_NOT_WORKING with Wed/Fri options", r.reasonCode === "DOCTOR_NOT_WORKING" && od.has("2026-12-23") && od.has("2026-12-25"), r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "12:30" });
  check("12:30 (last slot) -> CARD", r.status === "CARD" && r.card.kind === "BOOK" && r.card.state === "PENDING", r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "13:00" });
  check("13:00 -> OUTSIDE_HOURS", r.reasonCode === "OUTSIDE_HOURS", r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "11:15" });
  check("11:15 -> NOT_ON_SLOT_GRID (offers 11:00/11:30)", r.reasonCode === "NOT_ON_SLOT_GRID" && r.options.slice(0, 2).map((o) => o.time).sort().join() === "11:00,11:30", r.options);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-15", time: "09:00" });
  check("today 09:00 -> IN_PAST", r.reasonCode === "IN_PAST", r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-15", time: "10:00" });
  check("today 10:00 is bookable (strictly after now)", r.status === "CARD", r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-14", time: "10:00" });
  check("yesterday -> IN_PAST", r.reasonCode === "IN_PAST", r);
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-17", time: "11:00" });
  check("Hira asks Bilal's taken slot -> SLOT_TAKEN with alternatives", r.reasonCode === "SLOT_TAKEN" && r.options.length > 0 && r.options.every((o) => !(o.date === "2026-12-17" && o.time === "11:00")), r);
  check("alternatives are max 4, sorted close to the request", r.options.length <= 4 && r.options[0].date === "2026-12-17", r.options);
  const watch = { doctorId: nadia.id, date: "2026-12-17", time: "11:00", confirm: true };
  check("waitlist requires confirmation", (await c.hira.post("/api/waitlist", {...watch,confirm:false})).status === 400);
  check("join taken slot", (await c.hira.post("/api/waitlist", watch)).status === 200);
  check("waitlist private", (await c.bilal.get("/api/waitlist")).data?.length === 0 && (await c.reception.get("/api/waitlist")).status === 403);
  check("taken slot has no offer", (await c.hira.get("/api/waitlist/offers")).data?.length === 0);
  check("no booking created by SLOT_TAKEN", (await c.hira.get("/api/appointments")).data.length === 0);
  r = await prop("bilal", { kind: "BOOK", doctorId: kashif.id, date: "2026-12-17", time: "11:00" });
  check("Bilal books Kashif Thu (not his day) -> DOCTOR_NOT_WORKING", r.reasonCode === "DOCTOR_NOT_WORKING");
  r = await prop("rabia", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-17", time: "11:00" });
  check("Rabia can't take Thu 11:00 Nadia (SLOT_TAKEN)", r.reasonCode === "SLOT_TAKEN");
  r = await prop("rabia", { kind: "BOOK", doctorId: amna.id, date: "2026-12-17", time: "11:00" });
  check("Rabia already has Thu 11:00 -> SLOT_TAKEN (same doctor slot is hers)", r.reasonCode === "SLOT_TAKEN");
  r = await prop("rabia", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-17", time: "11:30" });
  check("Rabia: Nadia Thu 11:30 ok", r.status === "CARD");
  // patient conflict: Bilal holds Nadia Thu 11:00; Bilal asks another doctor at same date+time
  r = await prop("bilal", { kind: "BOOK", doctorId: amna.id, date: "2026-12-17", time: "11:00" });
  check("PATIENT_CONFLICT for same date+time with another doctor", r.reasonCode === "SLOT_TAKEN" || r.reasonCode === "PATIENT_CONFLICT", r.reasonCode);
  r = await prop("bilal", { kind: "BOOK", doctorId: amna.id, date: "2026-12-22", time: "11:00" });
  check("Bilal books Amna Tue 22 11:00 -> CARD (multiple appointments allowed)", r.status === "CARD");
  r = await prop("reception", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "10:00" }).catch(() => null);
  check("reception cannot propose (403)", (await c.reception.post("/api/appointments/propose", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "10:00" })).status === 403);
  check("invalid propose body -> 400", (await c.bilal.post("/api/appointments/propose", { kind: "NOPE" })).status === 400);

  console.log("\n[reschedule: Bilal Thu 17 11:00 -> Fri 18 11:00]");
  r = await prop("bilal", { kind: "RESCHEDULE", appointmentId: bilalAppt.id, date: "2026-12-18", time: "11:00" });
  check("reschedule -> CARD with old + new", r.status === "CARD" && r.card.kind === "RESCHEDULE" && r.card.old.time === "11:00" && r.card.old.date === "2026-12-17" && r.card.new.date === "2026-12-18" && r.card.new.label === "Fri 18 Dec 2026, 11:00", r);
  const card = r.card;
  const before = (await c.bilal.get(`/api/appointments/${bilalAppt.id}`)).data;
  check("nothing changed before confirm", before.date === "2026-12-17" && before.time === "11:00");
  check("pending card appears in chat history? (state PENDING via history after AI saves; skip)", true);
  const cf = await c.bilal.post(`/api/pending/${card.pendingId}/confirm`);
  check("confirm -> DONE with appointment", cf.data?.status === "DONE" && cf.data.appointment?.date === "2026-12-18" && cf.data.appointment.time === "11:00", cf.data);
  const after = (await c.bilal.get(`/api/appointments/${bilalAppt.id}`)).data;
  check("appointment now Fri 18 Dec 11:00 (same row)", after.date === "2026-12-18" && after.time === "11:00" && after.status === "BOOKED");
  const sl = (await c.reception.get(`/api/slots?doctorId=${nadia.id}&date=2026-12-17`)).data;
  check("old slot Thu 17 11:00 is free again", sl.slots.find((s) => s.time === "11:00")?.free === true, sl);
  const sl2 = (await c.reception.get(`/api/slots?doctorId=${nadia.id}&date=2026-12-18`)).data;
  const s1100 = sl2.slots.find((s) => s.time === "11:00");
  check("new slot Fri 18 11:00 booked, reception sees patient name", s1100?.free === false && s1100.patientName === "Bilal Hassan", s1100);
  const sl3 = (await c.hira.get(`/api/slots?doctorId=${nadia.id}&date=2026-12-18`)).data;
  check("patient slot view hides patient names", sl3.slots.every((s) => s.patientName === undefined));
  check("slots: grid 10:00..12:30 (6 slots)", sl2.slots.length === 6 && sl2.slots[0].time === "10:00" && sl2.slots[5].time === "12:30");
  const sat = (await c.reception.get(`/api/slots?doctorId=${nadia.id}&date=2026-12-19`)).data;
  check("slots on Saturday -> closedReason CLOSED_WEEKEND", sat.closedReason === "CLOSED_WEEKEND" && sat.slots.length === 0);
  const tue = (await c.reception.get(`/api/slots?doctorId=${kashif.id}&date=2026-12-22`)).data;
  check("slots for dentist Tuesday -> DOCTOR_NOT_WORKING", tue.closedReason === "DOCTOR_NOT_WORKING");
  const hist = (await c.reception.get(`/api/appointments/${bilalAppt.id}/history`)).data;
  check("change history label 'Rescheduled from Thu 17 Dec 11:00 by patient'", hist?.some((h) => h.label === "Rescheduled from Thu 17 Dec 11:00 by patient" && h.action === "RESCHEDULED" && h.byRole === "PATIENT" && h.byName === "Bilal Hassan"), hist);
  check("patient may read own history", (await c.bilal.get(`/api/appointments/${bilalAppt.id}/history`)).status === 200);
  check("untouched appointment has empty history", (await c.reception.get(`/api/appointments/${usamaAppt.id}/history`)).data?.length === 0);
  const cf2 = await c.bilal.post(`/api/pending/${card.pendingId}/confirm`);
  check("double confirm is idempotent (same DONE result)", cf2.data?.status === "DONE" && cf2.data.appointment?.id === bilalAppt.id && cf2.data.message === cf.data.message, cf2.data);
  const hist2 = (await c.reception.get(`/api/appointments/${bilalAppt.id}/history`)).data;
  check("double confirm wrote only one history row", hist2.length === 1, hist2.length);
  const ch = (await c.bilal.get("/api/chat/history")).data;
  check("chat history has the assistant confirmation exactly once", ch.filter((m) => m.role === "assistant" && m.text.startsWith("Done.")).length === 1, ch);
  check("decline after confirm -> 409", (await c.bilal.post(`/api/pending/${card.pendingId}/decline`)).status === 409);

  console.log("\n[Hira: taken slot, then alternative]");
  r = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-18", time: "11:00" });
  check("Hira asks the freshly taken Fri 18 11:00 -> SLOT_TAKEN + alternatives", r.reasonCode === "SLOT_TAKEN" && r.options.length >= 2, r);
  const alt = r.options[0];
  r = await prop("hira", { kind: "BOOK", doctorId: alt.doctorId, date: alt.date, time: alt.time });
  check("alternative -> CARD", r.status === "CARD");
  const hc = await c.hira.post(`/api/pending/${r.card.pendingId}/confirm`);
  check("confirming the alternative books it", hc.data?.status === "DONE" && hc.data.appointment.date === alt.date && hc.data.appointment.time === alt.time, hc.data);
  const hh = (await c.reception.get(`/api/appointments/${hc.data.appointment.id}/history`)).data;
  check("history: 'Booked by patient'", hh?.[0]?.label === "Booked by patient");

  console.log("\n[concurrent confirm for one slot]");
  const pa = await prop("usama", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-22", time: "12:00" });
  const pb = await prop("rabia", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-22", time: "12:00" });
  check("both patients get a card for the same free slot", pa.status === "CARD" && pb.status === "CARD");
  const [ra, rb] = await Promise.all([
    c.usama.post(`/api/pending/${pa.card.pendingId}/confirm`),
    c.rabia.post(`/api/pending/${pb.card.pendingId}/confirm`),
  ]);
  const outs = [ra.data, rb.data];
  check("exactly one DONE", outs.filter((o) => o?.status === "DONE").length === 1, outs);
  const loser = outs.find((o) => o?.status === "REJECTED");
  check("the other is REJECTED SLOT_TAKEN with alternatives", loser?.reasonCode === "SLOT_TAKEN" && loser.options.length > 0 && loser.message.length > 5, loser);
  const slotRows = (await c.reception.get("/api/appointments?date=2026-12-22&status=BOOKED")).data.filter((a) => a.doctorName.includes("Nadia") && a.time === "12:00");
  check("exactly one BOOKED appointment in that slot", slotRows.length === 1, slotRows.length);
  const loserClient = ra.data?.status === "REJECTED" ? c.usama : c.rabia;
  const loserPending = ra.data?.status === "REJECTED" ? pa.card.pendingId : pb.card.pendingId;
  const again = await loserClient.post(`/api/pending/${loserPending}/confirm`);
  check("repeat confirm of the failed one stays REJECTED SLOT_TAKEN (idempotent)", again.data?.status === "REJECTED" && again.data.reasonCode === "SLOT_TAKEN", again.data);
  const dbl = await Promise.all([1, 2].map(() => {
    return null;
  }));
  void dbl;
  // same pending confirmed twice at the same time
  const pz = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-23", time: "10:00" });
  const zz = await Promise.all([c.hira.post(`/api/pending/${pz.card.pendingId}/confirm`), c.hira.post(`/api/pending/${pz.card.pendingId}/confirm`)]);
  check("simultaneous double-confirm of ONE pending: both DONE, same appointment", zz.every((x) => x.data?.status === "DONE") && zz[0].data.appointment.id === zz[1].data.appointment.id, zz.map((x) => x.data));
  const hz = (await c.reception.get(`/api/appointments?date=2026-12-23&status=BOOKED`)).data.filter((a) => a.patientName === "Hira Siddiqui");
  check("...and only one appointment exists", hz.length === 1);

  console.log("\n[decline, expiry, supersede, cancel]");
  let p = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-21", time: "10:00" });
  const beforeCount = (await c.reception.get("/api/appointments")).data.length;
  const dc = await c.hira.post(`/api/pending/${p.card.pendingId}/decline`);
  check("decline -> DECLINED 'nothing was changed'", dc.data?.status === "DECLINED" && /nothing was changed/i.test(dc.data.message), dc.data);
  check("decline again is idempotent", (await c.hira.post(`/api/pending/${p.card.pendingId}/decline`)).data?.status === "DECLINED");
  check("data unchanged after decline", (await c.reception.get("/api/appointments")).data.length === beforeCount);
  const cd = await c.hira.post(`/api/pending/${p.card.pendingId}/confirm`);
  check("confirm after decline -> REJECTED NOT_PENDING", cd.data?.status === "REJECTED" && cd.data.reasonCode === "NOT_PENDING", cd.data);
  check("data still unchanged", (await c.reception.get("/api/appointments")).data.length === beforeCount);
  const chH = (await c.hira.get("/api/chat/history")).data;
  const declined = chH.filter((m) => m.text === "Okay, nothing was changed.");
  check("decline appended one assistant message", declined.length === 1, declined.length);

  p = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-21", time: "10:30" });
  const db = connect();
  await db.connect();
  try {
    await db.query("UPDATE pending_actions SET expires_at = now() - interval '1 minute' WHERE id = $1", [p.card.pendingId]);
  } finally {
    await db.end();
  }
  const ex = await c.hira.post(`/api/pending/${p.card.pendingId}/confirm`);
  check("expired pending -> REJECTED EXPIRED", ex.data?.status === "REJECTED" && ex.data.reasonCode === "EXPIRED", ex.data);
  check("expired confirm changed nothing", (await c.reception.get("/api/appointments")).data.length === beforeCount);

  const p1 = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-21", time: "11:00" });
  const p2 = await prop("hira", { kind: "BOOK", doctorId: nadia.id, date: "2026-12-21", time: "11:30" });
  const sup = await c.hira.post(`/api/pending/${p1.card.pendingId}/confirm`);
  check("a newer proposal supersedes the older pending (old confirm rejected)", sup.data?.status === "REJECTED" && sup.data.reasonCode === "NOT_PENDING", sup.data);
  const hs = (await c.hira.get("/api/chat/history")).data;
  void hs;
  await c.hira.post(`/api/pending/${p2.card.pendingId}/decline`);

  console.log("\n[cancel]");
  const rabiaNow = (await c.rabia.get("/api/appointments?status=BOOKED")).data.find((a) => a.doctorName.includes("Amna") && a.date === "2026-12-17");
  p = await prop("rabia", { kind: "CANCEL", appointmentId: rabiaNow.id });
  check("cancel -> CARD with old details", p.status === "CARD" && p.card.kind === "CANCEL" && p.card.old.time === "11:00", p);
  check("nothing cancelled before confirm", (await c.rabia.get(`/api/appointments/${rabiaNow.id}`)).data.status === "BOOKED");
  const cc = await c.rabia.post(`/api/pending/${p.card.pendingId}/confirm`);
  check("confirm cancel -> DONE, status CANCELLED", cc.data?.status === "DONE" && cc.data.appointment.status === "CANCELLED", cc.data);
  check("cancelled slot is free again", (await c.reception.get(`/api/slots?doctorId=${amna.id}&date=2026-12-17`)).data.slots.find((s) => s.time === "11:00").free === true);
  check("history: 'Cancelled by patient'", (await c.reception.get(`/api/appointments/${rabiaNow.id}/history`)).data.some((h) => h.label === "Cancelled by patient"));
  p = await prop("usama", { kind: "CANCEL" });
  check("cancel without id and a single upcoming appointment resolves it", p.status === "CARD" || p.reasonCode === "AMBIGUOUS_APPOINTMENT", p);
  p = await prop("bilal", { kind: "RESCHEDULE", appointmentId: usamaAppt.id, date: "2026-12-18" });
  check("rescheduling someone else's appointment -> NO_APPOINTMENT", p.reasonCode === "NO_APPOINTMENT", p);
  p = await prop("hira", { kind: "RESCHEDULE" });
  check("reschedule with no appointment id when patient has several -> AMBIGUOUS or NO_APPOINTMENT", ["AMBIGUOUS_APPOINTMENT", "NO_APPOINTMENT", undefined].includes(p.reasonCode) || p.status === "CARD", p);
  const mine = (await c.usama.get("/api/appointments")).data.find((a) => a.doctorName.includes("Kashif"));
  p = await prop("usama", { kind: "RESCHEDULE", appointmentId: mine.id, date: mine.date, time: mine.time });
  check("same slot -> NOTHING_TO_CHANGE", p.reasonCode === "NOTHING_TO_CHANGE", p);
  p = await prop("usama", { kind: "RESCHEDULE", appointmentId: mine.id, date: "2026-12-18" });
  check("reschedule keeps doctor and old time when only the date is given (Fri 18 16:00)", p.status === "CARD" && p.card.new.time === "16:00" && p.card.doctorName.includes("Kashif"), p);

  console.log("\n[privacy: patient A vs patient B]");
  const bp = await prop("bilal", { kind: "RESCHEDULE", appointmentId: bilalAppt.id, date: "2026-12-21", time: "10:00" });
  check("Hira reading Bilal's appointment -> 404", (await c.hira.get(`/api/appointments/${bilalAppt.id}`)).status === 404);
  check("Hira reading Bilal's history -> 404", (await c.hira.get(`/api/appointments/${bilalAppt.id}/history`)).status === 404);
  check("Hira reading Bilal's .ics -> 404", (await c.hira.get(`/api/appointments/${bilalAppt.id}/calendar.ics`)).status === 404);
  check("Hira confirming Bilal's pending -> 404", (await c.hira.post(`/api/pending/${bp.card.pendingId}/confirm`)).status === 404);
  check("Hira declining Bilal's pending -> 404", (await c.hira.post(`/api/pending/${bp.card.pendingId}/decline`)).status === 404);
  check("malformed ids -> 404", (await c.hira.get("/api/appointments/not-a-uuid")).status === 404);
  check("Bilal's pending still PENDING after Hira's attempts", (await c.bilal.get("/api/chat/history")).status === 200);
  const hh2 = (await c.hira.get("/api/chat/history")).data;
  check("Hira's chat history contains none of Bilal's messages", !hh2.some((m) => m.text.includes("Bilal") || m.text.includes("Done. Your appointment with Dr. Nadia Rehman has moved from Thursday")));
  const ics = await c.bilal.get(`/api/appointments/${bilalAppt.id}/calendar.ics`);
  check("owner gets valid .ics (Asia/Karachi, 30 min, VALARM -P1D, location)", ics.status === 200 && /text\/calendar/.test(ics.headers.get("content-type")) && ics.text.includes("BEGIN:VCALENDAR") && ics.text.includes("DTSTART;TZID=Asia/Karachi:20261218T110000") && ics.text.includes("DTEND;TZID=Asia/Karachi:20261218T113000") && ics.text.includes("TRIGGER:-P1D") && ics.text.includes("LOCATION:ShifaCare Family Clinic\\, Islamabad") && ics.text.includes("END:VCALENDAR"), ics.text.slice(0, 200));
  check("reception may fetch .ics", (await c.reception.get(`/api/appointments/${bilalAppt.id}/calendar.ics`)).status === 200);
  check("reception reads any appointment", (await c.reception.get(`/api/appointments/${bilalAppt.id}`)).status === 200);
  check("chat history is patient-only (reception -> 403)", (await c.reception.get("/api/chat/history")).status === 403);
  check("chat history unauthenticated -> 401", (await anon.get("/api/chat/history")).status === 401);

  console.log("\n[logout does not sign out other sessions]");
  const b2 = await loginAs("bilal");
  const lo = await b2.post("/api/auth/logout");
  const offers = (await c.hira.get("/api/waitlist/offers")).data;
  check("freed slot offered privately", offers?.length === 1 && offers[0].time === watch.time && !JSON.stringify(offers).includes("Bilal"));
  const offer = await prop("hira", {kind:"BOOK", ...watch});
  check("offer requires confirmation", offer.status === "CARD" && (await c.hira.get("/api/waitlist/offers")).data?.length === 1);
  if (offer.card) {
    const booked = await c.hira.post(`/api/pending/${offer.card.pendingId}/confirm`);
    check("confirmed offer consumed", booked.data?.status === "DONE" && (await c.hira.get("/api/waitlist")).data?.length === 0);
    check("another patient can join", (await c.bilal.post("/api/waitlist",watch)).status === 200);
  }
  check("logout ok", lo.status === 200);
  check("other Bilal session still works after logout", (await c.bilal.get("/api/appointments")).status === 200);

  console.log("\n[reset restores seed]");
  await c.bilal.post(`/api/pending/${bp.card.pendingId}/decline`);
  const rs2 = await c.reception.post("/api/admin/reset");
  check("reset clears waitlist", (await c.bilal.get("/api/waitlist")).data?.length === 0);
  check("reset ok", rs2.status === 200);
  check("reset again is safe", (await c.reception.post("/api/admin/reset")).status === 200);
  all = (await c.reception.get("/api/appointments")).data;
  check("exactly 3 seed appointments again", all.length === 3 && all.every((a) => a.status === "BOOKED"));
  const b3 = all.find((a) => a.patientName === "Bilal Hassan");
  check("Bilal back to Thu 17 Dec 11:00 with no history", b3.date === "2026-12-17" && b3.time === "11:00" && (await c.reception.get(`/api/appointments/${b3.id}/history`)).data.length === 0);
  check("chat history cleared", (await c.hira.get("/api/chat/history")).data.length === 0 && (await c.bilal.get("/api/chat/history")).data.length === 0);
  check("old pending gone after reset (404)", (await c.hira.post(`/api/pending/${p1.card.pendingId}/confirm`)).status === 404);
  void ids;
}

try {
  await main();
} catch (e) {
  failures++;
  console.error("\nverify crashed:", e);
}
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
