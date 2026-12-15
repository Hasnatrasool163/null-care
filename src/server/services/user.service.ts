import "server-only";
import { userRepo } from "../repositories/user.repo";
import { hashPassword } from "../auth/password";
import { Errors } from "../http";
import type { CreateUserInput } from "@/shared/schemas/user";

export const userService = {
  /** Creates a user with a chosen password (used by seed scripts / reception tooling). */
  async create(input: CreateUserInput) {
    if (await userRepo.findWithHashByEmail(input.email)) {
      throw Errors.conflict("This email is already registered", {
        email: "Email already in use",
      });
    }
    return userRepo.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
    });
  },
  listByRole: userRepo.listByRole,
};
