import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema, ROLES } from "./auth";

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(ROLES, { error: "Choose a role" }),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;
