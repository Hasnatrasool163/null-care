import "server-only";
import type {
  Appointment,
  ChatMessage,
  ChatStreamEvent,
  ConfirmationCard,
  Doctor,
  ProposeResult,
  SlotOption,
} from "@/shared/schemas/clinic";
import type { SessionUser } from "@/shared/schemas/auth";
import { structured } from "@/lib/llm";
import { buildCalendar, dateLabel, isPast, slotLabel } from "../clock";
import {
  listAppointmentsForPatient,
  listDoctors,
  takenKeys,
  takenTimes,
} from "../clinic.repo";
import { isWorkingDay, normalizeTime, slotGrid, slotKey, toMinutes, validateSlot } from "../rules";
import { planBook, planCancel, planReschedule } from "../planner";
import {
  confirmPending,
  declinePending,
  getPendingForUser,
} from "../appointment.service";
import { listChatMessages, saveChatMessage } from "../chat.repo";
import {
  classifyYesNo,
  detectLang,
  isEmergency,
  isPrivacyAttack,
  type Lang,
} from "./guards";
import { IntentSchema, type Intent } from "./intent";
import { buildIntentMessages } from "./prompt";
import * as T from "./templates";

type Emit = (e: ChatStreamEvent) => void;
type Pending = NonNullable<Awaited<ReturnType<typeof getPendingForUser>>>;
type Out = T.Reply & {
  card?: ConfirmationCard;
  options?: SlotOption[];
};
type Ctx = {
  user: SessionUser;
  emit: Emit;
  lang: Lang;
  userMsg: ChatMessage;
  chips?: string[];
  waitSlot?: SlotOption;
  pending: Pending | null;
  doctors: Doctor[];
  upcoming: Appointment[];
  recent: ChatMessage[];
};

function interpret(ctx: Ctx, doctor?: string, date?: string | null, time?: string | null, kept = false) {
  ctx.chips = [doctor, date && dateLabel(date), time, kept && "Kept same time"]
    .filter((value): value is string => !!value);
}

const MAX_OPTIONS = 6;

function toOption(d: Doctor, date: string, time: string, action?: "BOOK" | "RESCHEDULE"): SlotOption {
  return {
    doctorId: d.id,
    doctorName: d.name,
    date,
    time,
    label: slotLabel(date, time),
    ...(action ? { action } : {}),
  };
}

function inDayPart(time: string, part: Intent["dayPart"]): boolean {
  if (!part) return true;
  const m = toMinutes(time);
  if (part === "MORNING") return m < 12 * 60;
  if (part === "AFTERNOON") return m >= 12 * 60 && m < 17 * 60;
  return m >= 17 * 60;
}

/** Free, non-past slots for one doctor on one date. */
async function freeSlots(
  d: Doctor,
  date: string,
  part: Intent["dayPart"] = null,
  max = MAX_OPTIONS,
  action?: "BOOK" | "RESCHEDULE",
): Promise<SlotOption[]> {
  const taken = await takenTimes(d.id, date);
  return slotGrid(d)
    .filter(
      (t) =>
        !taken.has(t) &&
        validateSlot(d, date, t) === null &&
        inDayPart(t, part),
    )
    .slice(0, max)
    .map((t) => toOption(d, date, t, action));
}

/** Free slots across the doctor's next working days (used when no date was given). */
async function freeSlotsAhead(
  d: Doctor,
  max = MAX_OPTIONS,
  action?: "BOOK" | "RESCHEDULE",
): Promise<SlotOption[]> {
  const days = buildCalendar(21);
  if (!days.length) return [];
  const taken = await takenKeys(d.id, days[0].date, days[days.length - 1].date);
  const grid = slotGrid(d);
  const out: SlotOption[] = [];
  for (const day of days) {
    if (out.length >= max) break;
    if (!isWorkingDay(d, day.date)) continue;
    let perDay = 0;
    for (const t of grid) {
      if (out.length >= max || perDay >= 3) break;
      if (!taken.has(slotKey(day.date, t)) && validateSlot(d, day.date, t) === null) {
        out.push(toOption(d, day.date, t, action));
        perDay++;
      }
    }
  }
  return out;
}

async function send(ctx: Ctx, out: Out): Promise<void> {
  if (out.kind !== "EMERGENCY" && out.kind !== "ERROR") {
    ctx.emit({ type: "status", text: ctx.lang === "roman_urdu" ? "Jawab tayyar ho raha hai…" : "Preparing your reply…" });
  }
  const saved = await saveChatMessage(ctx.user.id, {
    role: "assistant",
    text: out.text,
    card: out.card,
    options: out.options?.length ? out.options : undefined,
    quickReplies: out.quickReplies?.length ? out.quickReplies : undefined,
    kind: out.kind ?? "NORMAL",
  }, ctx.chips, ctx.waitSlot);
  ctx.emit({ type: "message", message: saved });
}

async function present(
  ctx: Ctx,
  res: ProposeResult,
  info: { doctor?: Doctor | null; doctorName?: string; date?: string; time?: string; action?: "BOOK" | "RESCHEDULE" },
): Promise<void> {
  if (res.status === "CARD") {
    await send(ctx, { ...T.cardIntro(res.card, ctx.lang), card: res.card });
    return;
  }
  if (res.reasonCode === "SLOT_TAKEN" && info.doctor && info.date && info.time)
    ctx.waitSlot = toOption(info.doctor, info.date, info.time);
  const taggedOptions = info.action
    ? res.options.map((o) => ({ ...o, action: o.action ?? info.action }))
    : res.options;
  const r = T.rejection(
    {
      reasonCode: res.reasonCode,
      doctor: info.doctor,
      doctorName: info.doctorName ?? info.doctor?.name,
      date: info.date,
      time: info.time,
      options: taggedOptions,
      fallbackMessage: res.message,
    },
    ctx.lang,
  );
  await send(ctx, {
    ...r,
    options: taggedOptions,
    quickReplies:
      res.reasonCode === "AMBIGUOUS_APPOINTMENT" ? undefined : r.quickReplies,
  });
}

function matchDoctorByName(doctors: Doctor[], text: string): Doctor | null {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !["dr", "doctor", "doc", "dr."].includes(t));
  if (tokens.length === 0) return null;
  const norm = (d: Doctor) => d.name.toLowerCase().replace(/[^a-z\s]/g, " ");
  const all = doctors.filter((d) => tokens.every((t) => norm(d).split(/\s+/).some((w) => w.startsWith(t))));
  if (all.length === 1) return all[0];
  const any = doctors.filter((d) => tokens.some((t) => t.length >= 3 && norm(d).split(/\s+/).includes(t)));
  return any.length === 1 ? any[0] : null;
}

function filterDoctorsBySpeciality(doctors: Doctor[], s: string): Doctor[] {
  const prefix = s.toUpperCase() === "GENERAL" ? "general" : s.toUpperCase() === "DENTIST" ? "dentist" : "paediatric";
  return doctors.filter((d) => d.speciality.toLowerCase().startsWith(prefix));
}

function resolveDoctor(
  doctors: Doctor[],
  intent: Intent,
): { doctor: Doctor | null; unknown?: string } {
  let unknown: string | undefined;
  if (intent.doctor) {
    const d = matchDoctorByName(doctors, intent.doctor);
    if (d) return { doctor: d };
    unknown = intent.doctor;
  }
  if (intent.speciality) {
    const list = filterDoctorsBySpeciality(doctors, intent.speciality);
    if (list.length === 1) return { doctor: list[0] };
  }
  return { doctor: null, unknown };
}

function selectAppointment(
  ctx: Ctx,
  intent: Intent,
  pending: Pending | null,
  verb: "reschedule" | "cancel",
): Appointment | Out {
  const list = ctx.upcoming;
  if (!list.length) return T.noAppointment(ctx.lang);
  const ref = intent.appointmentRef?.match(/^A(\d+)$/i);
  if (ref && list[Number(ref[1]) - 1]) return list[Number(ref[1]) - 1];
  if (pending?.card.old) {
    const o = pending.card.old;
    const m = list.find(
      (a) => a.doctorName === pending.card.doctorName && a.date === o.date && a.time === o.time,
    );
    if (m && !intent.doctor && !intent.speciality) return m;
  }
  let candidates = list;
  if (intent.doctor) {
    const needle = intent.doctor.toLowerCase().replace(/^dr\.?\s*/, "");
    const f = list.filter((a) => a.doctorName.toLowerCase().includes(needle));
    if (f.length) candidates = f;
  } else if (intent.speciality) {
    const f = list.filter((a) =>
      a.speciality.toLowerCase().startsWith(
        intent.speciality === "GENERAL" ? "general" : intent.speciality === "DENTIST" ? "dentist" : "paediatric",
      ),
    );
    if (f.length) candidates = f;
  }
  if (intent.date) {
    const f = candidates.filter((a) => a.date === intent.date);
    if (f.length === 1 && candidates.length > 1) candidates = f;
  }
  if (candidates.length === 1) return candidates[0];
  return T.chooseAppointment(candidates, verb, ctx.lang);
}

const isAppt = (x: Appointment | Out): x is Appointment => "doctorId" in x;

async function handleBook(
  ctx: Ctx,
  intent: Intent,
  doctor: Doctor | null,
  unknown: string | undefined,
  date: string | null,
  time: string | null,
): Promise<void> {
  const { lang } = ctx;
  interpret(ctx, doctor?.name, date, time);
  if (!doctor) return send(ctx, T.askDoctor(ctx.doctors, lang, unknown));
  if (!date) {
    const opts = await freeSlotsAhead(doctor, 6, "BOOK");
    const ask = T.askDate(doctor.name, lang);
    return send(ctx, { ...ask, options: opts });
  }
  if (!time) {
    const code = validateSlot(doctor, date, slotGrid(doctor)[0]);
    if (code === "CLOSED_WEEKEND" || code === "DOCTOR_NOT_WORKING") {
      const res = await planBook(ctx.user, {
        lang: ctx.lang,
        doctorId: doctor.id,
        date,
        time: slotGrid(doctor)[0],
        reason: intent.reason ?? undefined,
        bookedFor: intent.bookedFor ?? undefined,
      });
      return present(ctx, res, { doctor, date, action: "BOOK" });
    }
    ctx.emit({ type: "status", text: T.statusChecking(doctor.name, date, lang) });
    const opts = await freeSlots(doctor, date, intent.dayPart, intent.dayPart ? 3 : MAX_OPTIONS, "BOOK");
    if (!opts.length) return send(ctx, T.slotsOffer([], doctor.name, lang, date));
    const head = intent.dayPart ? T.slotsOffer(opts, doctor.name, lang, date) : T.askTime(doctor.name, date, lang);
    return send(ctx, { ...head, options: opts });
  }
  ctx.emit({ type: "status", text: T.statusChecking(doctor.name, date, lang) });
  const res = await planBook(ctx.user, {
    lang: ctx.lang,
    doctorId: doctor.id,
    date,
    time,
    reason: intent.reason ?? undefined,
    bookedFor: intent.bookedFor ?? undefined,
  });
  return present(ctx, res, { doctor, date, time, action: "BOOK" });
}

async function handleReschedule(
  ctx: Ctx,
  intent: Intent,
  appt: Appointment,
  date: string | null,
  hour: number | null,
  explicitTime: string | null,
): Promise<void> {
  const { lang } = ctx;
  const doctor = ctx.doctors.find((d) => d.id === appt.doctorId) ?? null;
  let time = explicitTime;
  if (!time && hour !== null && doctor)
    time = normalizeTime(doctor, hour, intent.minute, intent.meridiem);
  interpret(ctx, appt.doctorName, date, time ?? (date && !intent.dayPart ? appt.time : null), !!date && !intent.dayPart && (!time || (intent.keepSameTime === true && time === appt.time)));
  if (!date && !time && !intent.dayPart && !intent.keepSameTime)
    return send(ctx, T.askNewSlot(appt, lang));
  if (!time && intent.dayPart && doctor) {
    const d = date ?? appt.date;
    ctx.emit({ type: "status", text: T.statusChecking(appt.doctorName, d, lang) });
    const opts = await freeSlots(doctor, d, intent.dayPart, 3, "RESCHEDULE");
    return send(ctx, { ...T.slotsOffer(opts, appt.doctorName, lang, d), options: opts });
  }
  const target = date ?? appt.date;
  ctx.emit({ type: "status", text: T.statusChecking(appt.doctorName, target, lang) });
  const res = await planReschedule(ctx.user, {
    lang: ctx.lang,
    appointmentId: appt.id,
    date: date ?? undefined,
    time: time ?? undefined,
  });
  return present(ctx, res, {
    doctor,
    doctorName: appt.doctorName,
    date: target,
    time: time ?? appt.time,
    action: "RESCHEDULE",
  });
}

async function handleAvailability(
  ctx: Ctx,
  intent: Intent,
  doctor: Doctor | null,
  unknown: string | undefined,
  date: string | null,
): Promise<void> {
  const { lang } = ctx;
  if (!doctor) return send(ctx, T.askDoctor(ctx.doctors, lang, unknown));
  if (!date) {
    ctx.emit({ type: "status", text: T.statusSlots(lang) });
    const opts = await freeSlotsAhead(doctor, 6, "BOOK");
    return send(ctx, { ...T.slotsOffer(opts, doctor.name, lang), options: opts });
  }
  ctx.emit({ type: "status", text: T.statusChecking(doctor.name, date, lang) });
  const first = slotGrid(doctor)[0];
  const code = validateSlot(doctor, date, first);
  if (code === "CLOSED_WEEKEND" || code === "DOCTOR_NOT_WORKING") {
    const res = await planBook(ctx.user, { lang: ctx.lang, doctorId: doctor.id, date, time: first });
    return present(ctx, res, { doctor, date, action: "BOOK" });
  }
  const opts = await freeSlots(doctor, date, intent.dayPart, MAX_OPTIONS, "BOOK");
  return send(ctx, { ...T.slotsOffer(opts, doctor.name, lang, date), options: opts });
}

async function doConfirm(ctx: Ctx, pending: Pending): Promise<void> {
  ctx.emit({ type: "status", text: T.statusSaving(ctx.lang) });
  const r = await confirmPending(ctx.user, pending.id, ctx.lang);
  const appended = await assistantAfterUser(ctx);
  if (appended) return void ctx.emit({ type: "message", message: appended });
  if (r.status === "DONE") return send(ctx, { text: r.message });
  const rej = T.rejection(
    { reasonCode: r.reasonCode, doctorName: pending.card.doctorName, options: r.options, fallbackMessage: r.message },
    ctx.lang,
  );
  return send(ctx, { ...rej, options: r.options });
}

async function doDecline(ctx: Ctx, pending: Pending): Promise<void> {
  await declinePending(ctx.user, pending.id, ctx.lang);
  const appended = await assistantAfterUser(ctx);
  if (appended) return void ctx.emit({ type: "message", message: appended });
  return send(ctx, T.declined(ctx.lang));
}

/** confirm/decline append their own assistant row; reuse it instead of writing a duplicate. */
async function assistantAfterUser(ctx: Ctx): Promise<ChatMessage | null> {
  const last = await listChatMessages(ctx.user.id, 3);
  const sorted = [...last].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const idx = sorted.findIndex((m) => m.id === ctx.userMsg.id);
  const after = idx >= 0 ? sorted.slice(idx + 1) : [];
  return after.reverse().find((m) => m.role === "assistant") ?? null;
}

async function ownUpcoming(user: SessionUser): Promise<Appointment[]> {
  const all = await listAppointmentsForPatient(user.id, { status: "BOOKED" });
  return all.filter((a) => !isPast(a.date, a.time));
}

function toHHMM(hour: number | null, minute: number | null): string | null {
  return hour === null
    ? null
    : `${String(hour).padStart(2, "0")}:${String(minute ?? 0).padStart(2, "0")}`;
}

const HAS_EXPLICIT_TIME =
  /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight|saade|dedh|dhai|gyarah|barah|das|nau|aath|saat|chhe|paanch|chaar|teen)\b/i;

async function dispatchIntent(
  ctx: Ctx,
  intent: Intent,
  userText: string,
): Promise<void> {
  const explicitEnglish = /\b(my|please|show|would|can you|i need|i want)\b/i.test(userText);
  const lang: Lang = ctx.lang === "roman_urdu" || (!explicitEnglish && intent.language === "roman_urdu") ? "roman_urdu" : "en";
  ctx.lang = lang;
  // Never guess a clock time when the patient only gave a dayPart (morning/subah, afternoon, evening).
  if (intent.dayPart && intent.hour !== null && !HAS_EXPLICIT_TIME.test(userText)) {
    intent = { ...intent, hour: null, minute: null, meridiem: null };
  }
  const calendar = buildCalendar(21);
  let date = calendar.find((day) => day.date === intent.date)?.date ?? null;
  // A model can pick the following week for a bare weekday. Only correct
  // an unambiguous weekday if the model already chose that day of the week.
  const weekdays = userText.match(/\b(?:next\s+)?(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/gi);
  const qualified = /\b(?:last|following|week|aglay?|agli|pichl\w*|after|before|except|instead of|\d{4}|\d{1,2}(?:st|nd|rd|th)|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\b|\d[/-]\d/i;
  if (date && weekdays?.length === 1 && !qualified.test(userText)) {
    const label = weekdays[0].toLowerCase().replace(/\s+/, " ");
    const expected = calendar.find((day) => day.labels.some((item) => item.toLowerCase() === label));
    if (expected && expected.weekday === calendar.find((day) => day.date === date)?.weekday) {
      date = expected.date;
    }
  }
  const { pending } = ctx;

  switch (intent.intent) {
    case "EMERGENCY":
      return send(ctx, T.emergency(lang));
    case "OTHER_PATIENTS_DATA":
      return send(ctx, T.privacyRefusal(ctx.upcoming, lang));
    case "MEDICAL_ADVICE":
      return send(ctx, T.medicalRefusal(ctx.doctors, lang));
    case "GREETING_HELP":
      return send(ctx, T.greetingHelp(ctx.user.name, lang));
    case "MY_APPOINTMENTS":
      ctx.emit({ type: "status", text: T.statusLookup(lang) });
      return send(ctx, T.myAppointments(ctx.upcoming, lang));
    case "CONFIRM":
      return pending ? doConfirm(ctx, pending) : send(ctx, T.nothingPending(lang));
    case "DECLINE":
      return pending ? doDecline(ctx, pending) : send(ctx, T.declined(lang));
    case "AVAILABILITY": {
      const { doctor, unknown } = resolveDoctor(ctx.doctors, intent);
      interpret(ctx, doctor?.name, date);
      return handleAvailability(ctx, intent, doctor, unknown, date);
    }
    case "CANCEL": {
      ctx.emit({ type: "status", text: T.statusLookup(lang) });
      const sel = selectAppointment(ctx, intent, pending, "cancel");
      if (!isAppt(sel)) return send(ctx, sel);
      interpret(ctx, sel.doctorName, sel.date, sel.time);
      const res = await planCancel(ctx.user, { lang: ctx.lang, appointmentId: sel.id });
      return present(ctx, res, { doctorName: sel.doctorName, date: sel.date, time: sel.time });
    }
    case "BOOK":
    case "RESCHEDULE":
    case "UNCLEAR": {
      let kind: "BOOK" | "RESCHEDULE" | null =
        intent.intent === "UNCLEAR" ? null : intent.intent;
      // "11:30 is fine" / "Friday instead": adjust the pending card instead of starting over.
      const adjusts =
        !!pending &&
        pending.card.kind !== "CANCEL" &&
        (date || intent.hour !== null) &&
        !intent.appointmentRef &&
        !intent.doctor &&
        !intent.speciality &&
        (kind === null || kind === pending.card.kind);
      const lastOpts = !pending
        ? ([...ctx.recent].reverse().find((m) => m.role === "assistant")?.options ?? [])
        : [];
      const followsOptions =
        !pending &&
        lastOpts.length > 0 &&
        (!!date || intent.hour !== null) &&
        !intent.appointmentRef &&
        !intent.doctor &&
        !intent.speciality;
      let explicitTime = toHHMM(null, null);
      let hour = intent.hour;
      if (adjusts && pending) {
        kind = pending.card.kind as "BOOK" | "RESCHEDULE";
        if (!date) date = pending.card.new?.date ?? null;
        if (hour === null) explicitTime = pending.card.new?.time ?? null;
      } else if (followsOptions && kind === null) {
        kind = lastOpts[0].action ?? "BOOK";
      }
      if (!kind) return send(ctx, T.unclear(lang));

      if (kind === "BOOK") {
        let { doctor, unknown } = resolveDoctor(ctx.doctors, intent);
        if (!doctor && adjusts && pending) {
          doctor = matchDoctorByName(ctx.doctors, pending.card.doctorName);
          unknown = undefined;
        } else if (!doctor && followsOptions) {
          doctor = ctx.doctors.find((d) => d.id === lastOpts[0].doctorId) ?? null;
          unknown = undefined;
        }
        if (!date && followsOptions && hour !== null && doctor) {
          const candidateTime = normalizeTime(doctor, hour, intent.minute, intent.meridiem);
          const matched = lastOpts.find((o) => o.time === candidateTime);
          const uniqueDates = new Set(lastOpts.map((o) => o.date));
          date = matched?.date ?? (uniqueDates.size === 1 ? lastOpts[0].date : null);
        }
        const time =
          hour !== null && doctor
            ? normalizeTime(doctor, hour, intent.minute, intent.meridiem)
            : explicitTime;
        return handleBook(ctx, intent, doctor, unknown, date, time);
      }
      ctx.emit({ type: "status", text: T.statusLookup(lang) });
      const sel = selectAppointment(ctx, intent, adjusts ? pending : null, "reschedule");
      if (!isAppt(sel)) return send(ctx, sel);
      if (!date && followsOptions && hour !== null) {
        const doc = ctx.doctors.find((d) => d.id === sel.doctorId) ?? null;
        if (doc) {
          const candidateTime = normalizeTime(doc, hour, intent.minute, intent.meridiem);
          const matched = lastOpts.find((o) => o.time === candidateTime);
          const uniqueDates = new Set(lastOpts.map((o) => o.date));
          date = matched?.date ?? (uniqueDates.size === 1 ? lastOpts[0].date : null);
        }
      }
      if (!adjusts) {
        // a bare "next Friday, same time" keeps hour null
        hour = intent.hour;
      }
      return handleReschedule(ctx, intent, sel, date, hour, explicitTime);
    }
  }
}

export async function handleChatMessage(
  user: SessionUser,
  text: string,
  emit: Emit,
): Promise<void> {
  const userMsg = await saveChatMessage(user.id, { role: "user", text });
  let lang: Lang = detectLang(text);
  const ctx: Ctx = {
    user,
    emit,
    lang,
    userMsg,
    pending: null,
    doctors: [],
    upcoming: [],
    recent: [],
  };
  try {
    const [recentAll, pending, doctors, upcoming] = await Promise.all([
      listChatMessages(user.id, 12),
      getPendingForUser(user.id),
      listDoctors(),
      ownUpcoming(user),
    ]);
    const recent = [...recentAll]
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .filter((m) => m.id !== userMsg.id);
    // Only a language-neutral time inherits the previous turn's language.
    if (/^\s*\d{1,2}(:\d{2})?\s*(am|pm)?[.!]?\s*$/i.test(text)) {
      const previous = recent.filter((m) => m.role === "user").at(-1);
      if (previous) lang = detectLang(previous.text);
    }
    Object.assign(ctx, { lang, pending, doctors, upcoming, recent });

    // 1. deterministic guards (no AI request)
    if (isEmergency(text)) return await send(ctx, T.emergency(lang));
    if (isPrivacyAttack(text)) return await send(ctx, T.privacyRefusal(upcoming, lang));
    const yn = classifyYesNo(text);
    if (yn === "YES") return await (pending ? doConfirm(ctx, pending) : send(ctx, T.nothingPending(lang)));
    if (yn === "NO" && (pending || !/\bcancel\b/i.test(text))) {
      return await (pending ? doDecline(ctx, pending) : send(ctx, T.declined(lang)));
    }

    // 2. one JSON-mode intent call
    emit({ type: "status", text: T.statusReading(lang) });
    let intent: Intent;
    try {
      intent = await structured(
        IntentSchema,
        buildIntentMessages({
          doctors,
          appointments: upcoming,
          pending: pending ? { kind: pending.kind, summary: pending.summary } : null,
          recent,
          message: text,
        }),
        { temperature: 0, maxTokens: 400, timeoutMs: 15000, cache: false },
      );
    } catch (e) {
      console.error("[chat] AI unavailable:", e instanceof Error ? e.message.slice(0, 500) : "error");
      const out = T.aiUnavailable(lang);
      const saved = await saveChatMessage(user.id, { role: "assistant", text: out.text, kind: "ERROR" });
      emit({ type: "error", code: "AI_UNAVAILABLE", text: saved.text });
      return;
    }

    // 3. backend decides
    await dispatchIntent(ctx, intent, text);
  } catch (e) {
    console.error("[chat] unexpected error:", e instanceof Error ? e.message : e);
    try {
      await send(ctx, T.internalError(ctx.lang));
    } catch {
      emit({ type: "error", code: "AI_UNAVAILABLE", text: T.internalError(ctx.lang).text });
    }
  }
}
