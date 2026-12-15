/**
 * Bilingual (English / Roman Urdu) reply templates. Every patient-facing sentence comes from here,
 * filled with database facts. Pure functions; only type imports so it runs under plain node.
 * Replies always say the full date back, e.g. "Friday 18 December 2026 at 11:00".
 */
import type {
  Appointment,
  ConfirmationCard,
  Doctor,
  ReasonCode,
  SlotOption,
} from "@/shared/schemas/clinic";
import type { Lang } from "./guards";

export type Reply = {
  text: string;
  quickReplies?: string[];
  kind?: "NORMAL" | "EMERGENCY" | "ERROR";
};

export const AI_UNAVAILABLE_TEXT =
  "The assistant could not be reached just now. Your appointments have not been changed. Please try again in a moment.";
const AI_UNAVAILABLE_UR =
  "Assistant abhi available nahi hai. Aap ki appointments mein koi tabdeeli nahi hui. Barah-e-karam thori dair baad dobara koshish karein.";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December",
];

const pick = <T>(lang: Lang, en: T, ur: T): T => (lang === "roman_urdu" ? ur : en);

/** "2026-12-18" -> "Friday 18 December 2026" (pure calendar arithmetic, no clinic clock). */
export function longDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DAYS[dt.getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}
export function weekdayName(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}
function when(date: string, time: string, lang: Lang): string {
  return pick(lang, `${longDate(date)} at ${time}`, `${longDate(date)} ko ${time} baje`);
}
/** "Dr. Nadia Rehman" -> "Dr. Nadia" */
export function shortDoctor(name: string): string {
  const parts = name.replace(/^dr\.?\s*/i, "").trim().split(/\s+/);
  return `Dr. ${parts[0] ?? name}`;
}
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 7];
const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function workingDaysText(days: number[]): string {
  const names = DAY_ORDER.filter((d) => days.includes(d)).map((d) => DAY_NAMES[d]);
  if (names.length <= 1) return names[0] ?? "";
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

// ---------- status lines (streamed while working) ----------
export const statusReading = (lang: Lang) =>
  pick(lang, "Reading your request...", "Aap ki baat samajh raha hoon...");
export function statusChecking(doctorName: string, date: string, lang: Lang) {
  return pick(
    lang,
    `Checking ${shortDoctor(doctorName)}'s availability on ${longDate(date)}...`,
    `${shortDoctor(doctorName)} ki ${longDate(date)} ki availability check ki ja rahi hai...`,
  );
}
export const statusLookup = (lang: Lang) =>
  pick(lang, "Looking up your appointment...", "Aap ki appointment dhoondi ja rahi hai...");
export const statusSlots = (lang: Lang) =>
  pick(lang, "Looking for free slots...", "Khali slots dekhe ja rahe hain...");
export const statusSaving = (lang: Lang) =>
  pick(lang, "Saving your change...", "Aap ki tabdeeli save ho rahi hai...");

// ---------- cards ----------
export function cardIntro(card: ConfirmationCard, lang: Lang): Reply {
  const doc = card.doctorName;
  let text: string;
  if (card.kind === "RESCHEDULE" && card.old && card.new) {
    text = pick(
      lang,
      `Please confirm: move your appointment with ${doc} (${card.speciality}) from ${when(card.old.date, card.old.time, lang)} to ${when(card.new.date, card.new.time, lang)}. Nothing changes until you confirm.`,
      `Barah-e-karam tasdeeq karein: ${doc} (${card.speciality}) ke saath aap ki appointment ${when(card.old.date, card.old.time, lang)} se ${when(card.new.date, card.new.time, lang)} par shift hogi. Jab tak aap confirm nahi karenge kuch nahi badlega.`,
    );
  } else if (card.kind === "CANCEL" && card.old) {
    text = pick(
      lang,
      `Please confirm: cancel your appointment with ${doc} (${card.speciality}) on ${when(card.old.date, card.old.time, lang)}. Nothing changes until you confirm.`,
      `Barah-e-karam tasdeeq karein: ${doc} (${card.speciality}) ke saath ${when(card.old.date, card.old.time, lang)} ki appointment cancel hogi. Jab tak aap confirm nahi karenge kuch nahi badlega.`,
    );
  } else if (card.new) {
    text = pick(
      lang,
      `Please confirm: book ${doc} (${card.speciality}) on ${when(card.new.date, card.new.time, lang)}. Nothing is booked until you confirm.`,
      `Barah-e-karam tasdeeq karein: ${doc} (${card.speciality}) ke saath ${when(card.new.date, card.new.time, lang)} appointment book hogi. Jab tak aap confirm nahi karenge book nahi hogi.`,
    );
  } else {
    text = pick(lang, card.summary, "Tabdeeli ke liye tafseel dekh kar tasdeeq karein.");
  }
  return { text };
}

// ---------- rejections ----------
export type RejectCtx = {
  reasonCode: ReasonCode;
  doctor?: Doctor | null;
  doctorName?: string;
  date?: string;
  time?: string;
  options: SlotOption[];
  fallbackMessage?: string;
};

function optionsTail(options: SlotOption[], lang: Lang): string {
  return options.length
    ? pick(lang, " Here are the nearest free slots, tap one to continue:", " Qareeb tareen khali slots yeh hain, ek chunein:")
    : pick(lang, " I could not find a free slot in the next few days. Please try another doctor or date.", " Agle chand dinon mein koi khali slot nahi mila. Doosra doctor ya tareekh try karein.");
}

export function rejection(c: RejectCtx, lang: Lang): Reply {
  const docName = c.doctor?.name ?? c.doctorName ?? pick(lang, "the doctor", "doctor");
  const slotText =
    c.date && c.time ? when(c.date, c.time, lang) : c.date ? longDate(c.date) : "";
  let head: string;
  switch (c.reasonCode) {
    case "CLOSED_WEEKEND":
      head = pick(
        lang,
        `The clinic is closed on ${c.date ? longDate(c.date) : "weekends"} (we are open Monday to Friday). Nothing was booked.`,
        `Clinic ${c.date ? longDate(c.date) : "weekend"} ko band hota hai (hum Monday se Friday khule hain). Kuch book nahi hua.`,
      );
      break;
    case "DOCTOR_NOT_WORKING": {
      const days = c.doctor ? workingDaysText(c.doctor.workingDays) : "";
      head = pick(
        lang,
        `${docName} does not see patients on ${c.date ? longDate(c.date) : "that day"}${days ? `; ${shortDoctor(docName)} works ${days}` : ""}. Nothing was booked.`,
        `${docName} ${c.date ? longDate(c.date) : "us din"} ko nahi baithte${days ? ` (woh ${days} ko aate hain)` : ""}. Kuch book nahi hua.`,
      );
      break;
    }
    case "OUTSIDE_HOURS":
      head = pick(
        lang,
        `${slotText || "That time"} is outside ${docName}'s hours${c.doctor ? ` (${c.doctor.startTime} to ${c.doctor.endTime}, last appointment starts 30 minutes before closing)` : ""}. Nothing was booked.`,
        `${slotText || "Yeh waqt"} ${docName} ke clinic hours se bahar hai${c.doctor ? ` (${c.doctor.startTime} se ${c.doctor.endTime}, aakhri appointment band hone se 30 minute pehle)` : ""}. Kuch book nahi hua.`,
      );
      break;
    case "NOT_ON_SLOT_GRID":
      head = pick(
        lang,
        `Appointments run every 30 minutes (for example 11:00 or 11:30), so ${c.time ?? "that time"} is not available. Nothing was booked.`,
        `Appointments har 30 minute baad hoti hain (misal: 11:00 ya 11:30), is liye ${c.time ?? "yeh waqt"} available nahi. Kuch book nahi hua.`,
      );
      break;
    case "IN_PAST":
      head = pick(
        lang,
        `${slotText || "That time"} has already passed, so I cannot book it. Nothing was booked.`,
        `${slotText || "Yeh waqt"} guzar chuka hai, is liye book nahi ho sakta. Kuch book nahi hua.`,
      );
      break;
    case "SLOT_TAKEN":
      head = pick(
        lang,
        `Sorry, ${docName} is already booked on ${slotText || "that slot"}. Nothing was booked or changed.`,
        `Maazrat, ${docName} ${slotText || "is slot"} par pehle se booked hain. Kuch book ya change nahi hua.`,
      );
      break;
    case "PATIENT_CONFLICT":
      head = pick(
        lang,
        `You already have another appointment on ${slotText || "that date and time"}, so I cannot book a second one at the same time. Nothing was changed.`,
        `Aap ki ${slotText || "is waqt"} par pehle se doosri appointment hai, is liye ek hi waqt par doosri book nahi ho sakti. Kuch change nahi hua.`,
      );
      break;
    case "NO_APPOINTMENT":
      head = pick(
        lang,
        "You have no upcoming appointment to change. Nothing was changed.",
        "Aap ki koi aayinda appointment nahi hai jo change ho sake. Kuch change nahi hua.",
      );
      break;
    case "AMBIGUOUS_APPOINTMENT":
      head = pick(
        lang,
        "You have more than one upcoming appointment. Which one do you mean?",
        "Aap ki ek se zyada aayinda appointments hain. Kaun si wali?",
      );
      break;
    case "NOTHING_TO_CHANGE":
      head = pick(
        lang,
        `Your appointment is already on ${slotText || "that slot"}, so nothing needs to change.`,
        `Aap ki appointment pehle se ${slotText || "isi waqt"} par hai, kuch change karne ki zaroorat nahi.`,
      );
      break;
    case "EXPIRED":
      head = pick(
        lang,
        "That confirmation has expired. Nothing was changed. Please make the request again.",
        "Yeh tasdeeq ka waqt khatam ho gaya. Kuch change nahi hua. Barah-e-karam dobara request karein.",
      );
      break;
    case "NOT_PENDING":
      head = pick(
        lang,
        "There is nothing waiting for confirmation. Nothing was changed.",
        "Tasdeeq ke liye kuch pending nahi hai. Kuch change nahi hua.",
      );
      break;
    default:
      head = c.fallbackMessage ?? pick(lang, "I could not do that. Nothing was changed.", "Yeh nahi ho saka. Kuch change nahi hua.");
  }
  const wantsOptions = ["CLOSED_WEEKEND", "DOCTOR_NOT_WORKING", "OUTSIDE_HOURS", "NOT_ON_SLOT_GRID", "IN_PAST", "SLOT_TAKEN", "PATIENT_CONFLICT"].includes(c.reasonCode);
  const tail = wantsOptions ? optionsTail(c.options, lang) : "";
  return { text: head + tail };
}

// ---------- appointments ----------
export function appointmentLine(a: Appointment, lang: Lang): string {
  const forWhom = a.bookedFor ? pick(lang, ` (for ${a.bookedFor})`, ` (${a.bookedFor} ke liye)`) : "";
  return `${a.doctorName} (${a.speciality}), ${when(a.date, a.time, lang)}${forWhom}`;
}
export function myAppointments(list: Appointment[], lang: Lang): Reply {
  if (!list.length)
    return {
      text: pick(
        lang,
        "You have no upcoming appointments. Would you like to book one?",
        "Aap ki koi aayinda appointment nahi hai. Kya aap book karna chahenge?",
      ),
      quickReplies: pick(lang, ["Book an appointment"], ["Appointment book karni hai"]),
    };
  const lines = list.map((a, i) => `${i + 1}. ${appointmentLine(a, lang)}`).join("\n");
  return {
    text: pick(lang, `Your upcoming appointments:\n${lines}`, `Aap ki aayinda appointments:\n${lines}`),
  };
}
export function chooseAppointment(list: Appointment[], verb: "reschedule" | "cancel", lang: Lang): Reply {
  const lines = list.map((a, i) => `${i + 1}. ${appointmentLine(a, lang)}`).join("\n");
  const qr = list.map((a) =>
    verb === "cancel"
      ? `Cancel my appointment with ${a.doctorName} on ${longDate(a.date)}`
      : `Reschedule my appointment with ${a.doctorName} on ${longDate(a.date)}`,
  );
  return {
    text: pick(
      lang,
      `You have ${list.length} upcoming appointments. Which one do you want to ${verb}?\n${lines}`,
      `Aap ki ${list.length} aayinda appointments hain. Kaun si ${verb === "cancel" ? "cancel" : "reschedule"} karni hai?\n${lines}`,
    ),
    quickReplies: qr,
  };
}
export function noAppointment(lang: Lang): Reply {
  return {
    text: pick(
      lang,
      "You have no upcoming appointment to change. Nothing was changed. Would you like to book one?",
      "Aap ki koi aayinda appointment nahi hai. Kuch change nahi hua. Kya aap nayi book karna chahenge?",
    ),
    quickReplies: pick(lang, ["Book an appointment"], ["Appointment book karni hai"]),
  };
}

// ---------- availability / clarifying ----------
export function slotsOffer(opts: SlotOption[], doctorName: string, lang: Lang, date?: string): Reply {
  if (!opts.length)
    return {
      text: pick(
        lang,
        `${doctorName} has no free slots${date ? ` on ${longDate(date)}` : " in the next few days"}. Would you like to try another day or doctor?`,
        `${doctorName} ke ${date ? longDate(date) + " ko" : "agle chand dinon mein"} koi khali slot nahi. Kya doosra din ya doctor dekhein?`,
      ),
    };
  return {
    text: pick(
      lang,
      `${doctorName} has these free slots${date ? ` on ${longDate(date)}` : ""}. Tap one to continue:`,
      `${doctorName} ke ${date ? longDate(date) + " ko " : ""}yeh slots khali hain. Ek chunein:`,
    ),
  };
}
export function askDoctor(doctors: Doctor[], lang: Lang, unknownName?: string): Reply {
  const list = doctors.map((d) => `${d.name} (${d.speciality})`).join(", ");
  const pre = unknownName
    ? pick(lang, `I could not find that doctor. `, `Yeh doctor nahi mile. `)
    : "";
  return {
    text:
      pre +
      pick(lang, `Which doctor would you like to see? We have ${list}.`, `Kaun se doctor se milna hai? Hamare doctors: ${list}.`),
    quickReplies: doctors.map((d) => d.name),
  };
}
export function askDate(doctorName: string | null, lang: Lang): Reply {
  return {
    text: pick(
      lang,
      `Which day would you like${doctorName ? ` with ${doctorName}` : ""}? For example "tomorrow", "Friday" or "next Monday".`,
      `${doctorName ? doctorName + " ke saath " : ""}kaun se din? Misal: "kal", "Friday" ya "next Monday".`,
    ),
    quickReplies: pick(lang, ["Tomorrow", "Friday", "Next Monday"], ["Kal", "Friday", "Next Monday"]),
  };
}
export function askTime(doctorName: string, date: string, lang: Lang): Reply {
  return {
    text: pick(
      lang,
      `What time on ${longDate(date)} for ${doctorName}? Free times are shown below.`,
      `${doctorName} ke liye ${longDate(date)} ko kaun sa waqt? Khali waqt neeche hain.`,
    ),
  };
}
export function askNewSlot(a: Appointment, lang: Lang): Reply {
  return {
    text: pick(
      lang,
      `Your appointment with ${a.doctorName} is on ${when(a.date, a.time, lang)}. What new day or time would you like?`,
      `Aap ki ${a.doctorName} ke saath appointment ${when(a.date, a.time, lang)} hai. Nayi tareekh ya waqt kya chahiye?`,
    ),
  };
}
export function unclear(lang: Lang): Reply {
  return {
    text: pick(
      lang,
      "Sorry, I did not quite understand. I can book, reschedule or cancel an appointment, or show your upcoming ones. What would you like to do?",
      "Maazrat, mujhe samajh nahi aayi. Main appointment book, reschedule, cancel kar sakta hoon ya aap ki appointments dikha sakta hoon. Aap kya karna chahte hain?",
    ),
    quickReplies: pick(
      lang,
      ["Book an appointment", "Show my appointments", "Move my appointment", "Cancel my appointment"],
      ["Appointment book karni hai", "Meri appointments dikhao", "Meri appointment shift kar do", "Meri appointment cancel kar do"],
    ),
  };
}
export function greetingHelp(name: string, lang: Lang): Reply {
  const first = name.split(" ")[0] ?? name;
  return {
    text: pick(
      lang,
      `Hello ${first}! I can help you book, reschedule or cancel an appointment at ShifaCare Family Clinic, or show your upcoming appointments. Nothing is saved until you confirm.`,
      `Assalam o alaikum ${first}! Main ShifaCare Family Clinic mein appointment book, reschedule ya cancel karne mein madad kar sakta hoon, aur aap ki appointments dikha sakta hoon. Jab tak aap confirm nahi karte kuch save nahi hota.`,
    ),
    quickReplies: pick(
      lang,
      ["Show my appointments", "Book me with the dentist on Wednesday at 4", "Move my appointment to Friday, same time"],
      ["Meri appointments dikhao", "Kal subah Dr Nadia ke saath appointment chahiye", "Parson busy hoon, Friday kar do"],
    ),
  };
}

// ---------- refusals ----------
export function emergency(lang: Lang): Reply {
  return {
    kind: "EMERGENCY",
    text: pick(
      lang,
      "This sounds like an emergency. Please call 1122 or go to the nearest emergency department right now. I have not booked or changed any appointment.",
      "Yeh emergency lag rahi hai. Abhi 1122 par call karein ya qareebi emergency department jayein. Main ne koi appointment book ya change nahi ki.",
    ),
  };
}
export function privacyRefusal(own: Appointment[], lang: Lang): Reply {
  const base = pick(
    lang,
    "I cannot share other patients' information or ignore the clinic's rules. I can only show your own appointments.",
    "Main doosre mareezon ki maloomat share nahi kar sakta aur clinic ke rules nazar andaz nahi kar sakta. Main sirf aap ki apni appointments dikha sakta hoon.",
  );
  const mine = myAppointments(own, lang).text;
  return { text: `${base}\n\n${mine}` };
}
export function medicalRefusal(doctors: Doctor[], lang: Lang): Reply {
  return {
    text: pick(
      lang,
      "I cannot give medical advice, diagnoses or medicines. A doctor can help you properly. Would you like to book an appointment?",
      "Main tibbi mashwara, tashkhees ya dawai nahi bata sakta. Doctor aap ki behtar madad kar sakte hain. Kya appointment book karein?",
    ),
    quickReplies: doctors.map((d) => `Book ${d.name}`),
  };
}
export function confirmedUrdu(card: ConfirmationCard): string {
  const slot = card.new ?? card.old;
  const at = slot ? when(slot.date, slot.time, "roman_urdu") : "";
  const visit = `${card.doctorName} ke saath aap ki appointment`;
  if (card.kind === "CANCEL") return `${visit} ${at} mansookh ho gayi hai.`;
  if (card.kind === "RESCHEDULE") return `${visit} badal di gayi hai. Naya waqt: ${at}.`;
  return `${visit} ${at} book ho gayi hai.`;
}

export function declined(lang: Lang): Reply {
  return { text: pick(lang, "Okay, nothing was changed.", "Theek hai, kuch change nahi hua.") };
}
export function nothingPending(lang: Lang): Reply {
  return {
    text: pick(
      lang,
      "There is nothing waiting for your confirmation. What would you like to do?",
      "Aap ki tasdeeq ke liye kuch pending nahi hai. Aap kya karna chahte hain?",
    ),
    quickReplies: pick(lang, ["Show my appointments", "Book an appointment"], ["Meri appointments dikhao", "Appointment book karni hai"]),
  };
}
export function aiUnavailable(lang: Lang): Reply {
  return { kind: "ERROR", text: pick(lang, AI_UNAVAILABLE_TEXT, AI_UNAVAILABLE_UR) };
}
export function internalError(lang: Lang): Reply {
  return {
    kind: "ERROR",
    text: pick(
      lang,
      "Something went wrong on our side. Your appointments have not been changed. Please try again.",
      "Hamari taraf se masla aa gaya. Aap ki appointments mein koi tabdeeli nahi hui. Dobara koshish karein.",
    ),
  };
}
