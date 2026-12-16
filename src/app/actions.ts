"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n/config";
import { getLocale } from "@/lib/i18n/server";
import { normalizeAzPhone } from "@/lib/phone";
import { sendOtp, verifyOtp } from "@/lib/otp";
import { startSession, endSession } from "@/lib/session";

export async function setLocaleAction(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export type SendCodeState = { ok: true; phone: string; devCode?: string } | { ok: false; error: "invalidPhone" | "tooMany" };

export async function sendCodeAction(rawPhone: string): Promise<SendCodeState> {
  const phone = normalizeAzPhone(rawPhone);
  if (!phone) return { ok: false, error: "invalidPhone" };
  const res = await sendOtp(phone, await getLocale());
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, phone, devCode: res.devCode };
}

export async function verifyCodeAction(phone: string, code: string): Promise<{ ok: boolean }> {
  const normalized = normalizeAzPhone(phone);
  if (!normalized || !(await verifyOtp(normalized, code.trim()))) return { ok: false };
  await startSession(normalized);
  return { ok: true };
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}
