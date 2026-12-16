/** Prices are stored in qəpik (1 AZN = 100 qəpik). */
export function formatAzn(qepik: number): string {
  const azn = qepik / 100;
  return `${Number.isInteger(azn) ? azn.toFixed(0) : azn.toFixed(2)} ₼`;
}

export function parseAzn(input: string): number | null {
  const n = Number(String(input).replace(",", ".").trim());
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100);
}
