-- Complete in-app waitlist lifecycle: FIFO requests, expiring slot reservations,
-- and durable notifications for patients, reception, and the assigned doctor.
ALTER TABLE waitlist
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'OFFERED', 'FULFILLED', 'CANCELLED', 'EXPIRED')),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE waitlist DROP CONSTRAINT IF EXISTS waitlist_patient_id_doctor_id_appt_date_appt_time_key;
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_active_request_uniq
  ON waitlist(patient_id, doctor_id, appt_date, appt_time)
  WHERE status IN ('ACTIVE', 'OFFERED');
CREATE INDEX IF NOT EXISTS waitlist_queue_idx
  ON waitlist(doctor_id, appt_date, appt_time, created_at)
  WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS waitlist_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  waitlist_id uuid NOT NULL REFERENCES waitlist(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  appt_date date NOT NULL,
  appt_time time NOT NULL,
  status text NOT NULL DEFAULT 'OFFERED'
    CHECK (status IN ('OFFERED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'REVOKED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  responded_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS waitlist_one_live_offer_per_slot
  ON waitlist_offers(doctor_id, appt_date, appt_time)
  WHERE status = 'OFFERED';
CREATE INDEX IF NOT EXISTS waitlist_offers_patient_idx
  ON waitlist_offers(patient_id, status, expires_at);
CREATE INDEX IF NOT EXISTS waitlist_offers_expiry_idx
  ON waitlist_offers(expires_at) WHERE status = 'OFFERED';

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN (
    'WAITLIST_JOINED', 'WAITLIST_OFFERED', 'WAITLIST_OFFER_EXPIRED',
    'WAITLIST_OFFER_ACCEPTED', 'WAITLIST_OFFER_DECLINED', 'WAITLIST_REQUEST_REMOVED',
    'WAITLIST_NEW_REQUEST', 'WAITLIST_OFFER_ACTIVITY'
  )),
  title text NOT NULL,
  message text NOT NULL,
  href text NOT NULL DEFAULT '/visits',
  entity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_user_feed_idx
  ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON notifications(user_id) WHERE read_at IS NULL;
