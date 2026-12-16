/** Replace {name} placeholders: fmt("Hi {name}", { name: "Elvin" }) */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const MONTHS: Record<string, string[]> = {
  az: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};

/** "2026-12-16" -> "16 dekabr" / "16 Dec" / "16 декабря" */
export function formatDay(date: string, locale: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${(MONTHS[locale] ?? MONTHS.az)[m - 1]}`;
}
