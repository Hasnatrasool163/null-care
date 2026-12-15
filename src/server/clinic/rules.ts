import "server-only";
import type { Doctor, ReasonCode } from "@/shared/schemas/clinic";
import { addDays, isPast, weekdayOf } from "./clock";

// Pure rules (no I/O). The clinic clock is read only through ./clock.

export type Slot = { date: string; time: string };

export const slotKey = (date: string, time: string) => `${date} ${time}`;

export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
export function fromMinutes(n: number): string {
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

export function isWorkingDay(doctor: Doctor, date: string): boolean {
  const wd = weekdayOf(date);
  return wd <= 5 && doctor.workingDays.includes(wd);
}

/** Bookable slot starts for one working day: start ... end-30min. */
export function slotGrid(doctor: Doctor): string[] {
  const out: string[] = [];
  for (let m = toMinutes(doctor.startTime); m + 30 <= toMinutes(doctor.endTime); m += 30) {
    out.push(fromMinutes(m));
  }
  return out;
}

/** null = the slot is valid for this doctor (taken-ness is checked elsewhere). */
export function validateSlot(doctor: Doctor, date: string, time: string): ReasonCode | null {
  if (isPast(date, time)) return "IN_PAST";
  const wd = weekdayOf(date);
  if (wd > 5) return "CLOSED_WEEKEND";
  if (!doctor.workingDays.includes(wd)) return "DOCTOR_NOT_WORKING";
  if (toMinutes(time) % 30 !== 0) return "NOT_ON_SLOT_GRID";
  if (!slotGrid(doctor).includes(time)) return "OUTSIDE_HOURS";
  return null;
}

/**
 * Turns a spoken time into "HH:MM". With an explicit meridiem it is exact. Without one,
 * hours 1-7 mean PM; 8-11 take whichever reading falls inside the doctor's hours (default AM);
 * 12 is noon; 0 and 13-23 are 24-hour times.
 */
export function normalizeTime(
  doctor: Doctor,
  hour: number,
  minute: number | null | undefined,
  meridiem?: string | null,
): string {
  const mm = minute ?? 0;
  let h = hour;
  if (meridiem === "PM") h = hour < 12 ? hour + 12 : hour;
  else if (meridiem === "AM") h = hour === 12 ? 0 : hour;
  else if (hour >= 1 && hour <= 7) h = hour + 12;
  else if (hour >= 8 && hour <= 11) {
    const am = h * 60 + mm;
    const pm = (h + 12) * 60 + mm;
    const inside = (v: number) => v >= toMinutes(doctor.startTime) && v < toMinutes(doctor.endTime);
    h = !inside(am) && inside(pm) ? h + 12 : h;
  }
  return fromMinutes(h * 60 + mm);
}

/** The next `n` working days of the doctor strictly after `afterDate` (looks ahead 60 days). */
export function nextWorkingDays(doctor: Doctor, afterDate: string, n: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 60 && out.length < n; i++) {
    const d = addDays(afterDate, i);
    if (isWorkingDay(doctor, d)) out.push(d);
  }
  return out;
}

/**
 * Up to `n` free, non-past slots for the doctor, nearest to the requested date/time (same day first).
 * `taken` holds slotKey(date,time) of booked slots. If the requested date is not a working day the
 * result starts with the requested time (or the nearest slot) on the next two working days.
 */
export function nearestAlternatives(
  doctor: Doctor,
  date: string,
  time: string,
  taken: Set<string>,
  n = 4,
): Slot[] {
  const grid = slotGrid(doctor);
  const want = toMinutes(time);
  const days: string[] = [];
  if (isWorkingDay(doctor, date)) days.push(date);
  days.push(...nextWorkingDays(doctor, date, 8));
  const free = (d: string) => grid.filter((t) => !isPast(d, t) && !taken.has(slotKey(d, t)));
  const byCloseness = (d: string) =>
    free(d).sort((a, b) => Math.abs(toMinutes(a) - want) - Math.abs(toMinutes(b) - want));

  const result: Slot[] = [];
  const seen = new Set<string>();
  const push = (d: string, t: string) => {
    const k = slotKey(d, t);
    if (!seen.has(k) && result.length < n) {
      seen.add(k);
      result.push({ date: d, time: t });
    }
  };
  if (!isWorkingDay(doctor, date)) {
    // Spread over the next two working days first.
    for (const d of days.slice(0, 2)) {
      const best = byCloseness(d)[0];
      if (best) push(d, best);
    }
  }
  for (const d of days) {
    for (const t of byCloseness(d)) push(d, t);
    if (result.length >= n) break;
  }
  // Within the same day keep a readable order (closest first is already applied); sort by date then time
  // only among entries of equal day distance is unnecessary: keep closeness order.
  return result;
}
