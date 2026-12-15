import "server-only";
import { userRepo } from "../repositories/user.repo";
import { hashPassword, verifyPassword } from "../auth/password";
import { createSession, destroySession, readSession } from "../auth/session";
import { ApiError, checkRateLimit, Errors } from "../http";
import type {
  ChangePasswordInput,
  LoginInput,
  SessionUser,
} from "@/shared/schemas/auth";

/** One generic response for every failed sign-in (unknown email, wrong password, deactivated). */
const signInFailed = () =>
  new ApiError(
    401,
    "SIGN_IN_FAILED",
    "We couldn't sign you in. Check your email and password.",
  );

export const authService = {
  async login(input: LoginInput) {
    await checkRateLimit(`login:email:${input.email.toLowerCase()}`, 10, 60_000);

    const found = await userRepo.findWithHashByEmail(input.email);
    if (!found || !(await verifyPassword(input.password, found.passwordHash))) {
      throw signInFailed();
    }
    if (!found.isActive) throw signInFailed();
    // Multiple concurrent sessions allowed: just issue a cookie for the current session_version.
    await createSession(found.user.id, found.user.role, found.sessionVersion);
    return found.user;
  },

  /** Revokes all sessions of the user (bumps session_version) and clears this cookie. */
  async logout() {
    const sess = await readSession();
    if (sess) await userRepo.bumpSession(sess.userId);
    await destroySession();
  },

  async changePassword(user: SessionUser, input: ChangePasswordInput) {
    await checkRateLimit(`change-pw:${user.id}`, 10, 60_000);
    const found = await userRepo.findWithHashById(user.id);
    if (
      !found ||
      !(await verifyPassword(input.currentPassword, found.passwordHash))
    ) {
      throw Errors.unauthorized("Current password is incorrect");
    }
    const next = await userRepo.updatePasswordAndBumpSession(
      user.id,
      await hashPassword(input.newPassword),
    );
    if (next === null) throw Errors.notFound("User not found");
    await createSession(user.id, user.role, next);
    return { changed: true };
  },
};
