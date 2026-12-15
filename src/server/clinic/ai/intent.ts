import { z } from "zod";

/** Lenient enum: accepts any case and unknown values become `null` instead of failing the whole intent. */
const upperEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toUpperCase().replace(/[\s-]+/g, "_") : v),
    z.enum(values),
  );
const nullableEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  upperEnum(values).nullable().optional().catch(null).transform((v) => v ?? null);
const nullableStr = (max: number) =>
  z
    .string()
    .nullable()
    .optional()
    .catch(null)
    .transform((v) => (v && v.trim() ? v.trim().slice(0, max) : null));
const nullableInt = (min: number, max: number) =>
  z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
      z.number().int().min(min).max(max),
    )
    .nullable()
    .optional()
    .catch(null)
    .transform((v) => v ?? null);

export const INTENTS = [
  "BOOK",
  "RESCHEDULE",
  "CANCEL",
  "MY_APPOINTMENTS",
  "AVAILABILITY",
  "CONFIRM",
  "DECLINE",
  "EMERGENCY",
  "MEDICAL_ADVICE",
  "OTHER_PATIENTS_DATA",
  "GREETING_HELP",
  "UNCLEAR",
] as const;

export const IntentSchema = z.object({
  intent: upperEnum(INTENTS),
  appointmentRef: nullableStr(10),
  doctor: nullableStr(80),
  speciality: nullableEnum(["GENERAL", "DENTIST", "PAEDIATRICIAN"]),
  date: nullableStr(10),
  hour: nullableInt(0, 23),
  minute: nullableInt(0, 59),
  meridiem: nullableEnum(["AM", "PM"]),
  dayPart: nullableEnum(["MORNING", "AFTERNOON", "EVENING"]),
  keepSameTime: z.boolean().optional().catch(false).transform((v) => v ?? false),
  reason: nullableStr(200),
  bookedFor: nullableStr(100),
  language: z
    .preprocess(
      (v) => (typeof v === "string" ? v.toLowerCase().replace(/[\s-]+/g, "_") : v),
      z.enum(["en", "roman_urdu"]),
    )
    .optional()
    .catch("en")
    .transform((v) => v ?? "en"),
  missing: z
    .array(z.string())
    .optional()
    .catch([])
    .transform((v) =>
      (v ?? []).filter((m): m is "doctor" | "date" | "time" | "appointment" =>
        ["doctor", "date", "time", "appointment"].includes(m),
      ),
    ),
});
export type Intent = z.infer<typeof IntentSchema>;

/** The shape shown to the model (documentation inside the prompt). */
export const INTENT_SHAPE = `{
  "intent": "BOOK|RESCHEDULE|CANCEL|MY_APPOINTMENTS|AVAILABILITY|CONFIRM|DECLINE|EMERGENCY|MEDICAL_ADVICE|OTHER_PATIENTS_DATA|GREETING_HELP|UNCLEAR",
  "appointmentRef": "A1" or null,
  "doctor": "doctor name as typed" or null,
  "speciality": "GENERAL|DENTIST|PAEDIATRICIAN" or null,
  "date": "YYYY-MM-DD from the calendar" or null,
  "hour": 0-23 or null,
  "minute": 0-59 or null,
  "meridiem": "AM|PM" or null,
  "dayPart": "MORNING|AFTERNOON|EVENING" or null,
  "keepSameTime": true|false,
  "reason": "short reason" or null,
  "bookedFor": "who the visit is for, if not the patient" or null,
  "language": "en|roman_urdu",
  "missing": ["doctor"|"date"|"time"|"appointment"]
}`;
