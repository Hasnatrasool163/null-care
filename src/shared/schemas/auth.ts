import { z } from "zod";

// Shared by the browser forms AND the API routes: one source of truth for validation.
export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(60, "Name is too long");

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address")
  .max(120);

/** Minimal policy (demo accounts use simple passwords). */
export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(72, "Password is too long");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "New password must be different from current password",
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const ROLES = ["RECEPTION", "PATIENT", "DOCTOR"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  RECEPTION: "Reception",
  PATIENT: "Patient",
  DOCTOR: "Doctor",
};
/** Where each role lands after login. */
export const ROLE_HOME: Record<Role, string> = {
  PATIENT: "/chat",
  RECEPTION: "/reception",
  DOCTOR: "/schedule",
};

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};
