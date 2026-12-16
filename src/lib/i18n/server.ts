import "server-only";
import { cookies, headers } from "next/headers";
import az, { type Dict } from "./az";
import en from "./en";
import ru from "./ru";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from "./config";

const DICTS: Record<Locale, Dict> = { az, en, ru };

export function getDict(locale: Locale): Dict {
  return DICTS[locale];
}

/** Locale from the cookie, else from the browser's Accept-Language, else Azerbaijani. */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  const accept = ((await headers()).get("accept-language") || "").toLowerCase();
  for (const part of accept.split(",")) {
    const code = part.trim().slice(0, 2);
    if (isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: DICTS[locale] };
}
