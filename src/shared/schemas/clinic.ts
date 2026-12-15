import { z } from "zod";

// ===== Shared contract for ShifaCare clinic booking. Change only after telling the other devs. =====

export type Role = "RECEPTION" | "PATIENT" | "DOCTOR";
export type Doctor = {
  id: string;
  name: string;
  speciality: string;
  workingDays: number[]; // 1=Mon..7=Sun
  startTime: string; // HH:MM
  endTime: string; // HH:MM
};
export type Appointment = {
  id: string;
  doctorId: string;
  doctorName: string;
  speciality: string;
  patientId: string;
  patientName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  dateLabel: string; // "Thu 17 Dec 2026"
  status: "BOOKED" | "CANCELLED";
  reason: string | null;
  bookedFor: string | null;
  latestChange?: string | null;
  createdAt: string;
};
export type ChangeLogEntry = {
  id: string;
  appointmentId: string;
  action: "CREATED" | "RESCHEDULED" | "CANCELLED";
  oldDate: string | null;
  oldTime: string | null;
  newDate: string | null;
  newTime: string | null;
  byName: string;
  byRole: Role;
  at: string;
  label: string; // "Rescheduled from Thu 17 Dec 11:00 by patient"
};
export type SlotOption = {
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  label: string; // "Fri 18 Dec 2026, 11:30"
  action?: "BOOK" | "RESCHEDULE";
};
export type WaitlistEntry = SlotOption & {
  id: string;
  status: "ACTIVE" | "OFFERED" | "FULFILLED" | "CANCELLED" | "EXPIRED";
  createdAt: string;
  offerId?: string;
  offerExpiresAt?: string;
};
export type WaitlistOffer = SlotOption & {
  id: string;
  waitlistId: string;
  expiresAt: string;
  createdAt: string;
};
export type ConfirmationCard = {
  pendingId: string;
  kind: "BOOK" | "RESCHEDULE" | "CANCEL";
  doctorName: string;
  speciality: string;
  old?: { date: string; time: string; label: string };
  new?: { date: string; time: string; label: string };
  summary: string;
  expiresAt: string;
  state: "PENDING" | "CONFIRMED" | "DECLINED" | "EXPIRED" | "FAILED";
};
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  card?: ConfirmationCard;
  options?: SlotOption[];
  quickReplies?: string[];
  kind?: "NORMAL" | "EMERGENCY" | "ERROR";
  createdAt: string;
};
export type ReasonCode =
  | "CLOSED_WEEKEND"
  | "DOCTOR_NOT_WORKING"
  | "OUTSIDE_HOURS"
  | "NOT_ON_SLOT_GRID"
  | "IN_PAST"
  | "SLOT_TAKEN"
  | "PATIENT_CONFLICT"
  | "NO_APPOINTMENT"
  | "AMBIGUOUS_APPOINTMENT"
  | "NOTHING_TO_CHANGE"
  | "EXPIRED"
  | "NOT_PENDING";

// POST /api/chat streams NDJSON lines (one JSON object per line):
export type ChatStreamEvent =
  | { type: "status"; text: string }
  | { type: "message"; message: ChatMessage }
  | { type: "error"; code: "AI_UNAVAILABLE" | "RATE_LIMITED" | "BAD_REQUEST"; text: string };

export type ClinicInfo = {
  today: string;
  todayLabel: string; // "Tue 15 Dec 2026"
  nowTime: string;
  doctors: Doctor[];
};

export type SlotsResponse = {
  doctor: Doctor;
  date: string;
  closedReason?: ReasonCode;
  slots: { time: string; free: boolean; reserved?: boolean; patientName?: string }[]; // patientName only for RECEPTION
};

// Result of propose / confirm / decline
export type ProposeResult =
  | { status: "CARD"; card: ConfirmationCard }
  | { status: "REJECTED"; reasonCode: ReasonCode; message: string; options: SlotOption[] };
export type ConfirmResult =
  | { status: "DONE"; message: string; appointment?: Appointment }
  | { status: "REJECTED"; reasonCode: ReasonCode; message: string; options: SlotOption[] };
export type DeclineResult = { status: "DECLINED"; message: string };

// ===== zod request schemas =====
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(500),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const proposeRequestSchema = z.object({
  kind: z.enum(["BOOK", "RESCHEDULE", "CANCEL"]),
  appointmentId: z.string().optional(),
  doctorId: z.string().optional(),
  date: ymd.optional(),
  time: hhmm.optional(),
  reason: z.string().max(200).optional(),
  bookedFor: z.string().max(100).optional(),
  waitlistOfferId: z.string().uuid().optional(),
});
export type ProposeRequest = z.infer<typeof proposeRequestSchema>;

export const appointmentFilterSchema = z.object({
  doctorId: z.string().optional(),
  date: ymd.optional(),
  status: z.enum(["BOOKED", "CANCELLED"]).optional(),
});
export type AppointmentFilter = z.infer<typeof appointmentFilterSchema>;

export const slotsQuerySchema = z.object({ doctorId: z.string(), date: ymd });

export const CLINIC_NAME = "ShifaCare Family Clinic, Islamabad";
export const CLINIC_TZ = "Asia/Karachi";
