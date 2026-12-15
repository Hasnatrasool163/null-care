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

/** Upserts users + doctors (never deletes them). `c` is a pg Client or PoolClient. */
export async function upsertUsersAndDoctors(c) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  // Few round trips (hosted DB): one statement per table via unnest.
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
  // working_days is an array, so doctors are upserted one by one (3 rows, one statement each,
  // sent without waiting between them).
  await Promise.all(
    DEMO_DOCTORS.map((d) =>
      c.query(
        `INSERT INTO doctors (id, name, speciality, working_days, start_time, end_time, user_id)
         VALUES ($1, $2, $3, $4, $5, $6, (SELECT id FROM users WHERE lower(email) = $7))
         ON CONFLICT (id) DO UPDATE
           SET name = EXCLUDED.name, speciality = EXCLUDED.speciality,
               working_days = EXCLUDED.working_days, start_time = EXCLUDED.start_time,
               end_time = EXCLUDED.end_time, user_id = EXCLUDED.user_id`,
        [d.id, d.name, d.speciality, d.workingDays, d.start, d.end, d.email],
      ),
    ),
  );
}

/** Deletes ONLY clinic transactional rows and restores the 3 seed appointments. One transaction. */
export async function resetDemoData(c) {
  await c.query("BEGIN");
  try {
    await upsertUsersAndDoctors(c);
    await c.query(
      `DELETE FROM change_log; DELETE FROM appointments; DELETE FROM chat_messages;
       DELETE FROM pending_actions; DELETE FROM waitlist;`,
    );
    await c.query(
      `INSERT INTO appointments (doctor_id, patient_id, appt_date, appt_time, reason, booked_for)
       SELECT d.id, u.id, t.d::date, t.tm::time, t.reason, t.bf
       FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[])
            AS t(doc, pat, d, tm, reason, bf)
       JOIN doctors d ON d.name = t.doc
       JOIN users u ON lower(u.email) = t.pat`,
      [
        DEMO_APPOINTMENTS.map((a) => a.doctor),
        DEMO_APPOINTMENTS.map((a) => a.patient),
        DEMO_APPOINTMENTS.map((a) => a.date),
        DEMO_APPOINTMENTS.map((a) => a.time),
        DEMO_APPOINTMENTS.map((a) => a.reason),
        DEMO_APPOINTMENTS.map((a) => a.bookedFor),
      ],
    );
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  }
}
