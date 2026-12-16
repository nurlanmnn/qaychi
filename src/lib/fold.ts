const FOLD: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ş: "s", ç: "c", ğ: "g", ё: "е" };

/** "Şəki" and "seki" compare equal, for people typing without Azerbaijani letters. */
export function fold(s: string) {
  return s.replace(/[İI]/g, "i").toLowerCase().replace(/[əıöüşçğё]/g, (c) => FOLD[c]);
}

/** The same mapping for SQL translate(), in both cases. Keep the two strings aligned. */
export const FOLD_FROM = "ƏəIıİÖöÜüŞşÇçĞğЁё";
export const FOLD_TO = "eeiiioouussccggее";
