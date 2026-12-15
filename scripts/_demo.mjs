// Single source of truth for demo accounts, doctors and seed appointments.
// Used by `npm run db:seed`, `npm run db:reset-demo` and POST /api/admin/reset.
import bcrypt from "bcryptjs";

export const DEMO_PASSWORD = "Demo123!";

export const DEMO_USERS = [
  { email: "reception@shifacare.example", name: "Reception Desk", role: "RECEPTION" },
  { email: "bilal@shifacare.example", name: "Bilal Hassan", role: "PATIENT" },
  { email: "usama@shifacare.example", name: "Usama Tariq", role: "PATIENT" },
  { email: "rabia@shifacare.example", name: "Rabia Anwar", role: "PATIENT" },
  { email: "hira@shifacare.example", name: "Hira Siddiqui", role: "PATIENT" },
  { email: "nadia@shifacare.example", name: "Dr. Nadia Rehman", role: "DOCTOR" },
  { email: "kashif@shifacare.example", name: "Dr. Kashif Mir", role: "DOCTOR" },
  { email: "amna@shifacare.example", name: "Dr. Amna Farooq", role: "DOCTOR" },
];

export const DEMO_DOCTORS = [
  {
    id: "5a1c0001-0000-4000-8000-000000000001",
    name: "Dr. Nadia Rehman",
    speciality: "General Physician",
    workingDays: [1, 2, 3, 4, 5],
    start: "10:00",
    end: "13:00",
    email: "nadia@shifacare.example",
  },
  {
    id: "5a1c0001-0000-4000-8000-000000000002",
    name: "Dr. Kashif Mir",
    speciality: "Dentist",
    workingDays: [1, 3, 5],
    start: "15:00",
    end: "18:00",
    email: "kashif@shifacare.example",
  },
  {
    id: "5a1c0001-0000-4000-8000-000000000003",
    name: "Dr. Amna Farooq",
    speciality: "Paediatrician",
    workingDays: [2, 4],
    start: "11:00",
    end: "14:00",
    email: "amna@shifacare.example",
  },
];

export const DEMO_APPOINTMENTS = [
  { patient: "bilal@shifacare.example", doctor: "Dr. Nadia Rehman", date: "2026-12-17", time: "11:00", reason: null, bookedFor: null },
  { patient: "usama@shifacare.example", doctor: "Dr. Kashif Mir", date: "2026-12-16", time: "16:00", reason: null, bookedFor: null },
  { patient: "rabia@shifacare.example", doctor: "Dr. Amna Farooq", date: "2026-12-17", time: "11:00", reason: "Child check-up", bookedFor: "Child" },
];

let cachedHash;
const demoPasswordHash = () => (cachedHash ??= bcrypt.hash(DEMO_PASSWORD, 10));

/** Upserts users + doctors (never deletes them). `c` is a pg Client or PoolClient. */
export async function upsertUsersAndDoctors(c) {
  const hash = await demoPasswordHash();
  // Few round trips (hosted DB): one statement per table.
  await c.query(
    `INSERT INTO users (name, email, password_hash, role, is_active)
     SELECT n, e, $3, r, true FROM unnest($1::text[], $2::text[], $4::text[]) AS t(n, e, r)
     ON CONFLICT (lower(email)) DO UPDATE
       SET name = EXCLUDED.name, role = EXCLUDED.role,
           password_hash = EXCLUDED.password_hash, is_active = true`,
    [
      DEMO_USERS.map((u) => u.name),
      DEMO_USERS.map((u) => u.email),
      hash,
      DEMO_USERS.map((u) => u.role),
    ],
  );
  await c.query(
    `INSERT INTO doctors (id, name, speciality, working_days, start_time, end_time, user_id)
     SELECT d.id, d.name, d.speciality, d.working_days, d.start_time, d.end_time,
            (SELECT id FROM users WHERE lower(email) = d.email)
     FROM jsonb_to_recordset($1::jsonb)
          AS d(id uuid, name text, speciality text, working_days int[], start_time time, end_time time, email text)
     ON CONFLICT (id) DO UPDATE
       SET name = EXCLUDED.name, speciality = EXCLUDED.speciality,
           working_days = EXCLUDED.working_days, start_time = EXCLUDED.start_time,
           end_time = EXCLUDED.end_time, user_id = EXCLUDED.user_id`,
    [
      JSON.stringify(
        DEMO_DOCTORS.map((d) => ({
          id: d.id,
          name: d.name,
          speciality: d.speciality,
          working_days: d.workingDays,
          start_time: d.start,
          end_time: d.end,
          email: d.email,
        })),
      ),
    ],
  );
}

const lit = (v) => (v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`);

/** Deletes ONLY clinic transactional rows and restores the 3 seed appointments. One transaction, one round trip. */
export async function resetDemoData(c) {
  const hash = await demoPasswordHash();
  const userValues = DEMO_USERS.map(
    (u) => `(${lit(u.name)}, ${lit(u.email)}, ${lit(hash)}, ${lit(u.role)}, true)`,
  ).join(", ");
  const docValues = DEMO_DOCTORS.map(
    (d) =>
      `(${lit(d.id)}::uuid, ${lit(d.name)}, ${lit(d.speciality)}, ARRAY[${d.workingDays.join(",")}]::int[], ${lit(d.start)}::time, ${lit(d.end)}::time, (SELECT id FROM users WHERE lower(email) = ${lit(d.email)}))`,
  ).join(", ");
  const apptValues = DEMO_APPOINTMENTS.map(
    (a) => `(${lit(a.doctor)}, ${lit(a.patient)}, ${lit(a.date)}::date, ${lit(a.time)}::time, ${lit(a.reason)}, ${lit(a.bookedFor)})`,
  ).join(", ");

  const sql = `
    BEGIN;
    INSERT INTO users (name, email, password_hash, role, is_active)
    VALUES ${userValues}
    ON CONFLICT (lower(email)) DO UPDATE
      SET name = EXCLUDED.name, role = EXCLUDED.role,
          password_hash = EXCLUDED.password_hash, is_active = true;

    INSERT INTO doctors (id, name, speciality, working_days, start_time, end_time, user_id)
    VALUES ${docValues}
    ON CONFLICT (id) DO UPDATE
      SET name = EXCLUDED.name, speciality = EXCLUDED.speciality,
          working_days = EXCLUDED.working_days, start_time = EXCLUDED.start_time,
          end_time = EXCLUDED.end_time, user_id = EXCLUDED.user_id;

    DELETE FROM change_log;
    DELETE FROM appointments;
    DELETE FROM chat_messages;
    DELETE FROM pending_actions;
    DELETE FROM notifications;
    DELETE FROM waitlist;

    INSERT INTO appointments (doctor_id, patient_id, appt_date, appt_time, reason, booked_for)
    SELECT d.id, u.id, t.d, t.tm, t.reason, t.bf
    FROM (VALUES ${apptValues}) AS t(doc, pat, d, tm, reason, bf)
    JOIN doctors d ON d.name = t.doc
    JOIN users u ON lower(u.email) = t.pat;
    COMMIT;
  `;
  try {
    await c.query(sql);
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  }
}
