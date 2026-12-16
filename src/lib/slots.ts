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
