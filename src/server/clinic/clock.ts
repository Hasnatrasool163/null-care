import "server-only";

// The ONLY module that reads the clinic clock. The clock is fixed and never advances.
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function clinicToday(): string {
  const v = process.env.CLINIC_TODAY?.trim();
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "2026-12-15";
}

export function clinicNowTime(): string {
  const v = process.env.CLINIC_NOW_TIME?.trim();
  return v && /^\d{2}:\d{2}$/.test(v) ? v : "09:00";
}

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y, m, d];
}

/** UTC-based calendar arithmetic on YYYY-MM-DD strings (no timezone effects). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 1=Mon..7=Sun */
export function weekdayOf(date: string): number {
  const [y, m, d] = parts(date);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return w === 0 ? 7 : w;
}

function dayName(date: string): string {
  return DAY_NAMES[weekdayOf(date) % 7];
}

/** "Thu 17 Dec 2026" */
export function dateLabel(date: string): string {
  const [y, m, d] = parts(date);
  return `${dayName(date).slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}

/** "Thursday 17 December 2026" */
export function longDateLabel(date: string): string {
  const [y, m, d] = parts(date);
  return `${dayName(date)} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Fri 18 Dec 2026, 11:30" */
export function slotLabel(date: string, time: string): string {
  return `${dateLabel(date)}, ${time}`;
}

/** Strict: a slot is bookable only if strictly after clinic "now". */
export function isPast(date: string, time: string): boolean {
  const today = clinicToday();
  if (date < today) return true;
  if (date > today) return false;
  return time <= clinicNowTime();
}

function dayNumber(date: string): number {
  const [y, m, d] = parts(date);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function buildCalendar(days = 21): { date: string; weekday: string; labels: string[] }[] {
  const today = clinicToday();
  // Monday of the current calendar week, then the following week is [+7, +13].
  const weekStart = addDays(today, -(weekdayOf(today) - 1));
  const out: { date: string; weekday: string; labels: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const weekday = dayName(date);
    const labels: string[] = [];
    if (i === 0) labels.push("today");
    if (i === 1) labels.push("tomorrow", "kal");
    if (i === 2) labels.push("day after tomorrow", "parson");
    if (i <= 6) labels.push(weekday);
    const weekIndex = Math.floor((dayNumber(date) - dayNumber(weekStart)) / 7);
    if (weekIndex === 1) labels.push(`next ${weekday}`);
    out.push({ date, weekday, labels });
  }
  return out;
}

export function calendarLines(days = 21): string[] {
  return buildCalendar(days).map(
    (c) => `${c.date} ${c.weekday} (${c.labels.length ? c.labels.join(", ") : "-"})`,
  );
}
