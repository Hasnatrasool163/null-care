-- ShifaCare clinic: doctors, appointments, change log, chat, pending confirmations, waitlist.

CREATE TABLE IF NOT EXISTS doctors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text   NOT NULL,
  speciality   text   NOT NULL,
  working_days int[]  NOT NULL,
  start_time   time   NOT NULL,
  end_time     time   NOT NULL,
  user_id      uuid   REFERENCES users(id) ON DELETE SET NULL,
  CHECK (start_time < end_time)
);
CREATE UNIQUE INDEX IF NOT EXISTS doctors_name_idx ON doctors (name);

CREATE TABLE IF NOT EXISTS appointments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id  uuid NOT NULL REFERENCES doctors(id),
  patient_id uuid NOT NULL REFERENCES users(id),
  appt_date  date NOT NULL,
  appt_time  time NOT NULL,
  status     text NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'CANCELLED')),
  reason     text CHECK (reason IS NULL OR char_length(reason) <= 200),
  booked_for text CHECK (booked_for IS NULL OR char_length(booked_for) <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (EXTRACT(MINUTE FROM appt_time) IN (0, 30) AND EXTRACT(SECOND FROM appt_time) = 0)
);
-- Never double-book a doctor.
CREATE UNIQUE INDEX IF NOT EXISTS appointments_doctor_slot_uniq
  ON appointments (doctor_id, appt_date, appt_time) WHERE status = 'BOOKED';
CREATE INDEX IF NOT EXISTS appointments_patient_idx ON appointments (patient_id);
CREATE INDEX IF NOT EXISTS appointments_date_idx ON appointments (appt_date);

CREATE TABLE IF NOT EXISTS change_log (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  action         text NOT NULL CHECK (action IN ('CREATED', 'RESCHEDULED', 'CANCELLED')),
  old_date       date,
  old_time       time,
  new_date       date,
  new_time       time,
  by_user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  by_role        text NOT NULL CHECK (by_role IN ('RECEPTION', 'PATIENT', 'DOCTOR')),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS change_log_appt_idx ON change_log (appointment_id, created_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role          text NOT NULL CHECK (role IN ('user', 'assistant')),
  text          text NOT NULL,
  card          jsonb,
  options       jsonb,
  quick_replies jsonb,
  kind          text,
  created_at    timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS chat_messages_user_idx ON chat_messages (user_id, created_at);

CREATE TABLE IF NOT EXISTS pending_actions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('BOOK', 'RESCHEDULE', 'CANCEL')),
  payload    jsonb NOT NULL,
  status     text NOT NULL DEFAULT 'PENDING'
             CHECK (status IN ('PENDING', 'CONFIRMED', 'DECLINED', 'EXPIRED', 'FAILED', 'SUPERSEDED')),
  result     jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS pending_actions_user_idx ON pending_actions (user_id, status);

CREATE TABLE IF NOT EXISTS waitlist (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id  uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  appt_date  date NOT NULL,
  appt_time  time NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, doctor_id, appt_date, appt_time)
);
