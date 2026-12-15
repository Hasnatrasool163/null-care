import "server-only";
import { query } from "../db";
import type { Role, SessionUser } from "@/shared/schemas/auth";

type Row = {
  id: string;
  name: string;
  email: string;
  role: Role;
  password_hash: string;
  is_active: boolean;
  session_version: number;
  created_at: Date;
};
const COLS =
  "id, name, email, role, password_hash, is_active, session_version, created_at";
const toUser = ({ id, name, email, role }: Row): SessionUser => ({
  id,
  name,
  email,
  role,
});

export const userRepo = {
  /** Active user whose session_version matches the cookie (logout/deactivation revoke immediately). */
  async findById(
    id: string,
    sessionVersion: number,
  ): Promise<SessionUser | null> {
    const rows = await query<Row>(
      `SELECT ${COLS} FROM users WHERE id = $1 AND is_active AND session_version = $2`,
      [id, sessionVersion],
    );
    return rows[0] ? toUser(rows[0]) : null;
  },

  async findAnyById(id: string): Promise<SessionUser | null> {
    const rows = await query<Row>(`SELECT ${COLS} FROM users WHERE id = $1`, [
      id,
    ]);
    return rows[0] ? toUser(rows[0]) : null;
  },

  async findWithHashByEmail(email: string) {
    const rows = await query<Row>(
      `SELECT ${COLS} FROM users WHERE lower(email) = lower($1)`,
      [email],
    );
    return rows[0]
      ? {
          user: toUser(rows[0]),
          passwordHash: rows[0].password_hash,
          isActive: rows[0].is_active,
          sessionVersion: rows[0].session_version,
        }
      : null;
  },

  async findWithHashById(id: string) {
    const rows = await query<Row>(
      `SELECT ${COLS} FROM users WHERE id = $1 AND is_active`,
      [id],
    );
    return rows[0]
      ? {
          user: toUser(rows[0]),
          passwordHash: rows[0].password_hash,
          sessionVersion: rows[0].session_version,
        }
      : null;
  },

  /** Replaces the password hash and bumps session_version (revokes every session of that user). */
  async updatePasswordAndBumpSession(
    id: string,
    passwordHash: string,
  ): Promise<number | null> {
    const rows = await query<{ session_version: number }>(
      `UPDATE users SET password_hash = $2, session_version = session_version + 1
       WHERE id = $1 RETURNING session_version`,
      [id, passwordHash],
    );
    return rows[0]?.session_version ?? null;
  },

  /** Signs out every browser of the user. */
  async bumpSession(id: string): Promise<void> {
    await query(
      "UPDATE users SET session_version = session_version + 1 WHERE id = $1",
      [id],
    );
  },

  async create(input: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
  }): Promise<SessionUser> {
    const rows = await query<Row>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING ${COLS}`,
      [input.name, input.email, input.passwordHash, input.role],
    );
    return toUser(rows[0]);
  },

  async listByRole(role: Role): Promise<SessionUser[]> {
    const rows = await query<Row>(
      `SELECT ${COLS} FROM users WHERE role = $1 AND is_active ORDER BY name`,
      [role],
    );
    return rows.map(toUser);
  },
};
