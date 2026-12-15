/**
 * In-memory fixtures that mimic the clinic API. Only used when NEXT_PUBLIC_USE_MOCKS=true
 * (development without the backend). State lives in module memory and resets on reload.
 */
import type {
  Appointment,
  AppointmentFilter,
  ChangeLogEntry,
  ChatMessage,
  ChatStreamEvent,
  ClinicInfo,
  ConfirmResult,
  ConfirmationCard,
  DeclineResult,
  Doctor,
  ProposeRequest,
  ProposeResult,
  SlotOption,
  SlotsResponse,
} from "@/shared/schemas/clinic";

const TODAY = "2026-12-15";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function dow(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun
}
function dateLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return `${DAYS[dow(date)]} ${d} ${MONTHS[m - 1]} ${y}`;
}
function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

const DOCTORS: Doctor[] = [
  { id: "d-nadia", name: "Dr. Nadia Rehman", speciality: "General Physician", workingDays: [1, 2, 3, 4, 5], startTime: "10:00", endTime: "13:00" },
  { id: "d-kashif", name: "Dr. Kashif Mir", speciality: "Dentist", workingDays: [1, 3, 5], startTime: "15:00", endTime: "18:00" },
  { id: "d-amna", name: "Dr. Amna Farooq", speciality: "Paediatrician", workingDays: [2, 4], startTime: "11:00", endTime: "14:00" },
];

const ME = { id: "u-bilal", name: "Bilal Hassan" };

function seedAppointments(): Appointment[] {
  const base = { createdAt: "2026-12-14T08:00:00.000Z", status: "BOOKED" as const };
  return [
    { ...base, id: "a1", doctorId: "d-nadia", doctorName: DOCTORS[0].name, speciality: DOCTORS[0].speciality, patientId: ME.id, patientName: ME.name, date: "2026-12-17", time: "11:00", dateLabel: dateLabel("2026-12-17"), reason: null, bookedFor: null },
    { ...base, id: "a2", doctorId: "d-kashif", doctorName: DOCTORS[1].name, speciality: DOCTORS[1].speciality, patientId: "u-usama", patientName: "Usama Tariq", date: "2026-12-16", time: "16:00", dateLabel: dateLabel("2026-12-16"), reason: null, bookedFor: null },
    { ...base, id: "a3", doctorId: "d-amna", doctorName: DOCTORS[2].name, speciality: DOCTORS[2].speciality, patientId: "u-rabia", patientName: "Rabia Anwar", date: "2026-12-17", time: "11:00", dateLabel: dateLabel("2026-12-17"), reason: "Child check-up", bookedFor: "Her child" },
  ];
}

let appts = seedAppointments();
let log: ChangeLogEntry[] = [];
let chat: ChatMessage[] = [];
const pendings = new Map<string, { card: ConfirmationCard; req: ProposeRequest }>();
let seq = 100;
const nid = (p: string) => `${p}-${++seq}`;

function slotTimes(d: Doctor) {
  const out: string[] = [];
  let [h, m] = d.startTime.split(":").map(Number);
  const [eh, em] = d.endTime.split(":").map(Number);
  while (h * 60 + m < eh * 60 + em) {
    out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    m += 30;
    if (m >= 60) { h++; m -= 60; }
  }
  return out;
}
function isTaken(doctorId: string, date: string, time: string, ignoreId?: string) {
  return appts.some((a) => a.status === "BOOKED" && a.doctorId === doctorId && a.date === date && a.time === time && a.id !== ignoreId);
}
function isFreeSlot(d: Doctor, date: string, time: string, ignoreId?: string) {
  const wd = dow(date) === 0 ? 7 : dow(date);
  if (!d.workingDays.includes(wd)) return false;
  if (!slotTimes(d).includes(time)) return false;
  if (date < TODAY || (date === TODAY && time <= "09:00")) return false;
  return !isTaken(d.id, date, time, ignoreId);
}
function nearest(d: Doctor, date: string, time: string, ignoreId?: string): SlotOption[] {
  const out: SlotOption[] = [];
  for (let i = 0; i < 10 && out.length < 4; i++) {
    const day = addDays(date, i);
    for (const t of slotTimes(d).sort((a, b) => Math.abs(+a.replace(":", "") - +time.replace(":", "")) - Math.abs(+b.replace(":", "") - +time.replace(":", "")))) {
      if (out.length < 4 && isFreeSlot(d, day, t, ignoreId))
        out.push({ doctorId: d.id, doctorName: d.name, date: day, time: t, label: `${dateLabel(day)}, ${t}` });
    }
  }
  return out;
}
const rid = () => new Date().toISOString();

export async function getClinicInfo(): Promise<ClinicInfo> {
  await wait(150);
  return { today: TODAY, todayLabel: dateLabel(TODAY), nowTime: "09:00", doctors: DOCTORS };
}

export async function listAppointments(f: AppointmentFilter): Promise<Appointment[]> {
  await wait(250);
  return appts
    .filter((a) => (!f.doctorId || a.doctorId === f.doctorId) && (!f.date || a.date === f.date) && (!f.status || a.status === f.status))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

export async function getAppointmentHistory(id: string): Promise<ChangeLogEntry[]> {
  await wait(200);
  return log.filter((l) => l.appointmentId === id);
}

export async function getSlots(doctorId: string, date: string): Promise<SlotsResponse> {
  await wait(200);
  const doctor = DOCTORS.find((d) => d.id === doctorId)!;
  const wd = dow(date) === 0 ? 7 : dow(date);
  if (wd >= 6) return { doctor, date, closedReason: "CLOSED_WEEKEND", slots: [] };
  if (!doctor.workingDays.includes(wd)) return { doctor, date, closedReason: "DOCTOR_NOT_WORKING", slots: [] };
  return {
    doctor,
    date,
    slots: slotTimes(doctor).map((time) => {
      const a = appts.find((x) => x.status === "BOOKED" && x.doctorId === doctorId && x.date === date && x.time === time);
      return { time, free: !a, patientName: a?.patientName };
    }),
  };
}

export async function propose(req: ProposeRequest): Promise<ProposeResult> {
  await wait(400);
  const appt = req.appointmentId ? appts.find((a) => a.id === req.appointmentId) : undefined;
  const doc = DOCTORS.find((d) => d.id === (req.doctorId ?? appt?.doctorId));
  if (req.kind !== "BOOK" && !appt) return { status: "REJECTED", reasonCode: "NO_APPOINTMENT", message: "I could not find that appointment.", options: [] };
  if (!doc) return { status: "REJECTED", reasonCode: "AMBIGUOUS_APPOINTMENT", message: "Which doctor?", options: [] };
  const date = req.date ?? appt?.date ?? TODAY;
  const time = req.time ?? appt?.time ?? "10:00";
  if (req.kind !== "CANCEL" && !isFreeSlot(doc, date, time, appt?.id))
    return { status: "REJECTED", reasonCode: "SLOT_TAKEN", message: `${dateLabel(date)} at ${time} is not available with ${doc.name}.`, options: nearest(doc, date, time, appt?.id) };
  const card: ConfirmationCard = {
    pendingId: nid("p"),
    kind: req.kind,
    doctorName: doc.name,
    speciality: doc.speciality,
    old: appt ? { date: appt.date, time: appt.time, label: `${appt.dateLabel}, ${appt.time}` } : undefined,
    new: req.kind === "CANCEL" ? undefined : { date, time, label: `${dateLabel(date)}, ${time}` },
    summary:
      req.kind === "CANCEL"
        ? `Cancel your appointment with ${doc.name} on ${dateLabel(date)} at ${time}.`
        : `${req.kind === "BOOK" ? "Book" : "Move to"} ${doc.name} on ${dateLabel(date)} at ${time}.`,
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    state: "PENDING",
  };
  pendings.set(card.pendingId, { card, req: { ...req, doctorId: doc.id, date, time } });
  return { status: "CARD", card };
}

function setState(pendingId: string, state: ConfirmationCard["state"]) {
  const p = pendings.get(pendingId);
  if (p) p.card.state = state;
  for (const m of chat) if (m.card?.pendingId === pendingId) m.card = { ...m.card, state };
}

export async function confirm(pendingId: string): Promise<ConfirmResult> {
  await wait(500);
  const p = pendings.get(pendingId);
  if (!p) return { status: "REJECTED", reasonCode: "NOT_PENDING", message: "That request is no longer pending.", options: [] };
  if (p.card.state === "CONFIRMED") return { status: "DONE", message: "Already confirmed." };
  const { req } = p;
  const doc = DOCTORS.find((d) => d.id === req.doctorId)!;
  const existing = req.appointmentId ? appts.find((a) => a.id === req.appointmentId) : undefined;
  if (req.kind !== "CANCEL" && !isFreeSlot(doc, req.date!, req.time!, existing?.id)) {
    setState(pendingId, "FAILED");
    return { status: "REJECTED", reasonCode: "SLOT_TAKEN", message: "Sorry, that slot was just taken.", options: nearest(doc, req.date!, req.time!, existing?.id) };
  }
  let result: Appointment | undefined;
  if (req.kind === "BOOK") {
    result = { id: nid("a"), doctorId: doc.id, doctorName: doc.name, speciality: doc.speciality, patientId: ME.id, patientName: ME.name, date: req.date!, time: req.time!, dateLabel: dateLabel(req.date!), status: "BOOKED", reason: req.reason ?? null, bookedFor: req.bookedFor ?? null, createdAt: rid() };
    appts.push(result);
    log.push({ id: nid("l"), appointmentId: result.id, action: "CREATED", oldDate: null, oldTime: null, newDate: result.date, newTime: result.time, byName: ME.name, byRole: "PATIENT", at: rid(), label: "Booked by patient" });
  } else if (existing && req.kind === "RESCHEDULE") {
    log.push({ id: nid("l"), appointmentId: existing.id, action: "RESCHEDULED", oldDate: existing.date, oldTime: existing.time, newDate: req.date!, newTime: req.time!, byName: ME.name, byRole: "PATIENT", at: rid(), label: `Rescheduled from ${existing.dateLabel.slice(0, 10)} ${existing.time} by patient` });
    existing.date = req.date!; existing.time = req.time!; existing.dateLabel = dateLabel(req.date!);
    result = existing;
  } else if (existing) {
    existing.status = "CANCELLED";
    log.push({ id: nid("l"), appointmentId: existing.id, action: "CANCELLED", oldDate: existing.date, oldTime: existing.time, newDate: null, newTime: null, byName: ME.name, byRole: "PATIENT", at: rid(), label: "Cancelled by patient" });
    result = existing;
  }
  setState(pendingId, "CONFIRMED");
  const message = req.kind === "CANCEL" ? "Your appointment has been cancelled." : `Done. You are booked with ${doc.name} on ${dateLabel(req.date!)} at ${req.time}.`;
  chat.push({ id: nid("m"), role: "assistant", text: message, createdAt: rid() });
  return { status: "DONE", message, appointment: result };
}

export async function decline(pendingId: string): Promise<DeclineResult> {
  await wait(300);
  setState(pendingId, "DECLINED");
  const message = "Okay, nothing was changed.";
  chat.push({ id: nid("m"), role: "assistant", text: message, createdAt: rid() });
  return { status: "DECLINED", message };
}

export async function getChatHistory(): Promise<ChatMessage[]> {
  await wait(200);
  return chat.map((m) => ({ ...m }));
}

export async function reset(): Promise<unknown> {
  await wait(500);
  appts = seedAppointments();
  log = [];
  chat = [];
  pendings.clear();
  return { ok: true };
}

export function icsFor(a: Appointment): string {
  const d = a.date.replace(/-/g, "");
  const t = a.time.replace(":", "") + "00";
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ShifaCare//EN", "BEGIN:VEVENT",
    `UID:${a.id}@shifacare.example`, `DTSTART;TZID=Asia/Karachi:${d}T${t}`,
    `SUMMARY:Appointment with ${a.doctorName}`, "LOCATION:ShifaCare Family Clinic\\, Islamabad",
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Appointment tomorrow", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

/** Very small scripted assistant, enough to exercise every UI state. */
export async function streamChat(
  message: string,
  onEvent: (e: ChatStreamEvent) => void | Promise<void>,
): Promise<void> {
  chat.push({ id: nid("m"), role: "user", text: message, createdAt: rid() });
  const lower = message.toLowerCase();
  const push = async (m: Omit<ChatMessage, "id" | "role" | "createdAt">) => {
    const full: ChatMessage = { id: nid("m"), role: "assistant", createdAt: rid(), ...m };
    chat.push(full);
    await onEvent({ type: "message", message: full });
  };
  await wait(300);
  if (/chest pain|breathe/.test(lower))
    return push({ kind: "EMERGENCY", text: "This could be an emergency. Please call 1122 or go to the nearest emergency department now. I have not booked anything." });
  if (/fail|error/.test(lower)) {
    const err = "The assistant could not be reached just now. Your appointments have not been changed. Please try again in a moment.";
    chat.push({ id: nid("m"), role: "assistant", kind: "ERROR", text: err, createdAt: rid() });
    return void (await onEvent({ type: "error", code: "AI_UNAVAILABLE", text: err }));
  }
  if (/friday|move|reschedule|kar do/.test(lower)) {
    await onEvent({ type: "status", text: "Reading your request..." });
    await wait(600);
    await onEvent({ type: "status", text: "Checking Dr. Nadia's availability on Friday 18 December 2026..." });
    await wait(600);
    const r = await propose({ kind: "RESCHEDULE", appointmentId: "a1", date: "2026-12-18" });
    if (r.status === "CARD") return push({ text: "Here is the change. Please confirm.", card: r.card });
    return push({ text: r.message, options: r.options });
  }
  if (/saturday|taken|hira/.test(lower)) {
    const r = await propose({ kind: "BOOK", doctorId: "d-nadia", date: "2026-12-17", time: "11:00" });
    if (r.status === "REJECTED") return push({ text: r.message, options: r.options });
  }
  if (/cancel/.test(lower)) {
    const r = await propose({ kind: "CANCEL", appointmentId: "a1" });
    if (r.status === "CARD") return push({ text: "Please confirm the cancellation.", card: r.card });
  }
  return push({ text: "Which doctor would you like to see?", quickReplies: DOCTORS.map((d) => d.name) });
}
