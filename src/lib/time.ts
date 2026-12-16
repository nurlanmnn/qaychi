/**
 * Azerbaijan is UTC+4 all year (no daylight saving since 2016), so we can use
 * a fixed offset instead of a timezone library.
 */
export const BAKU_OFFSET_MIN = 4 * 60;
const OFFSET_MS = BAKU_OFFSET_MIN * 60_000;

/** "2026-12-16" for the current day in Baku. */
export function bakuToday(now = new Date()): string {
  return new Date(now.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** A Baku-local date + minutes from midnight -> UTC Date. */
export function bakuToUtc(date: string, minutes: number): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, minutes) - OFFSET_MS);
}

/** UTC Date -> { date: "YYYY-MM-DD", minutes } in Baku time. */
export function utcToBaku(t: Date): { date: string; minutes: number } {
  const local = new Date(t.getTime() + OFFSET_MS);
  return { date: local.toISOString().slice(0, 10), minutes: local.getUTCHours() * 60 + local.getUTCMinutes() };
}

/** Weekday for a Baku date: 0 = Monday … 6 = Sunday. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));
}

/** 615 -> "10:15" */
export function minutesToHhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

/** "10:15" -> 615 */
export function hhmmToMinutes(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 24 || mi > 59 || h * 60 + mi > 24 * 60) return null;
  return h * 60 + mi;
}

/** Format a UTC Date as Baku-local "HH:MM". */
export function bakuHhmm(t: Date): string {
  return minutesToHhmm(utcToBaku(t).minutes);
}
