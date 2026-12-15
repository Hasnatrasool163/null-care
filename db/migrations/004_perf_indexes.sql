-- Additive performance indexes for ShifaCare clinic queries.

CREATE UNIQUE INDEX IF NOT EXISTS doctors_user_id_idx
  ON doctors (user_id) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS appointments_patient_slot_booked_idx
  ON appointments (patient_id, appt_date, appt_time) WHERE status = 'BOOKED';

CREATE INDEX IF NOT EXISTS pending_actions_user_active_idx
  ON pending_actions (user_id, created_at DESC) WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS chat_messages_user_order_idx
  ON chat_messages (user_id, created_at DESC, id DESC);
