-- Clinic roles, account deactivation, session revocation counter.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ALTER COLUMN role SET DEFAULT 'PATIENT';
ALTER TABLE users
  ADD CONSTRAINT users_role_check CHECK (role IN ('RECEPTION', 'PATIENT', 'DOCTOR'));

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
-- Bumped on logout / password change to revoke all cookies for the user.
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS users_role_idx ON users (role);
