/** Azerbaijani mobile operator prefixes (Azercell, Bakcell, Nar, Naxtel). */
const MOBILE_PREFIXES = ["10", "50", "51", "55", "60", "70", "77", "99"];

/**
 * Turn anything a person types ("050 123 45 67", "+994501234567", "501234567")
 * into E.164 (+994501234567). Returns null if it is not an AZ mobile number.
 */
export function normalizeAzPhone(input: string): string | null {
  let digits = (input || "").replace(/\D/g, "");
  if (digits.startsWith("994")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length !== 9) return null;
  if (!MOBILE_PREFIXES.includes(digits.slice(0, 2))) return null;
  return `+994${digits}`;
}

/** +994501234567 -> +994 50 123 45 67 */
export function formatAzPhone(e164: string): string {
  const d = e164.replace(/\D/g, "").slice(3);
  if (d.length !== 9) return e164;
  return `+994 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7)}`;
}
