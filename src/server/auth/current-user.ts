import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { readSession } from "./session";
import { userRepo } from "../repositories/user.repo";
import { ROLE_HOME, type Role, type SessionUser } from "@/shared/schemas/auth";

/** Who is logged in? Re-read from DB on every request (deactivation / logout revoke immediately). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const sess = await readSession();
  return sess ? userRepo.findById(sess.userId, sess.sessionVersion) : null;
});

/** Page-level guard: not logged in -> /login, wrong role -> that role's home. */
export async function requireRole(roles: Role[]): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect(ROLE_HOME[user.role]);
  return user;
}

/** Page-level guard for any logged-in user. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export { notFound };
