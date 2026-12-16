/** Pure scheduling helpers (no database), so they are easy to test. */

export type Interval = { start: number; end: number }; // minutes from Baku midnight

export type DayHours = { openMin: number; closeMin: number; closed: boolean } | undefined;

/**
 * Start times (minutes from midnight) at which a service of `durationMin`
 * fits inside opening hours without overlapping `busy`, and not before `notBeforeMin`.
 */
export function freeStarts(
  hours: DayHours,
  durationMin: number,
  stepMin: number,
  busy: Interval[],
  notBeforeMin = 0,
): number[] {
  if (!hours || hours.closed || durationMin <= 0) return [];
  const out: number[] = [];
  const first = Math.max(hours.openMin, Math.ceil(notBeforeMin / stepMin) * stepMin);
  for (let s = first; s + durationMin <= hours.closeMin; s += stepMin) {
    const e = s + durationMin;
    if (!busy.some((b) => s < b.end && b.start < e)) out.push(s);
  }
  return out;
}

/**
 * Start times for a home visit. The barber needs `travelMin` to get there and
 * `travelMin` to get back, and both must fit inside opening hours and between
 * other bookings. The returned times are when the barber arrives.
 */
export function freeHomeStarts(
  hours: DayHours,
  durationMin: number,
  stepMin: number,
  busy: Interval[],
  travelMin: number,
  notBeforeMin = 0,
): number[] {
  return freeStarts(hours, durationMin + 2 * travelMin, stepMin, busy, notBeforeMin).map((s) => s + travelMin);
}

/** A booking's busy time: home visits also block the travel there and back. */
export function busyInterval(start: number, end: number, atHome: boolean, travelMin: number): Interval {
  return atHome ? { start: start - travelMin, end: end + travelMin } : { start, end };
}

export type DepositMode = "off" | "fixed" | "percent" | "full";

/** Deposit in qəpik that a flagged customer must pay for a service of `price` qəpik. */
export function depositFor(mode: DepositMode, value: number, price: number): number {
  switch (mode) {
    case "fixed":
      return Math.min(Math.max(0, value), price || value);
    case "percent":
      return Math.round((price * Math.min(Math.max(0, value), 100)) / 100);
    case "full":
      return price;
    default:
      return 0;
  }
}
