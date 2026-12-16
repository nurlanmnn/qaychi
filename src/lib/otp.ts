import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSmsProvider } from "./sms";

const CODE_TTL_MS = 5 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;

function hash(phone: string, code: string) {
  return createHmac("sha256", process.env.SESSION_SECRET!).update(`${phone}:${code}`).digest("hex");
}

export type SendResult = { ok: true; devCode?: string } | { ok: false; error: "tooMany" };

/** Create a 4-digit code, store its hash and text it to the phone. */
export async function sendOtp(phone: string, locale: string): Promise<SendResult> {
  const hourAgo = new Date(Date.now() - 60 * 60_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), gt(schema.otpCodes.createdAt, hourAgo)));
  if (n >= MAX_SENDS_PER_HOUR) return { ok: false, error: "tooMany" };

  const code = String(randomInt(0, 10000)).padStart(4, "0");
  await db.insert(schema.otpCodes).values({
    phone,
    codeHash: hash(phone, code),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });

  const text =
    locale === "ru" ? `Qaychi: ваш код ${code}` : locale === "en" ? `Qaychi: your code is ${code}` : `Qaychi: kodunuz ${code}`;
  await getSmsProvider().send(phone, text);

  // DEV_SHOW_OTP shows the code on screen. Only for demos before a real SMS
  // provider is connected: with it on, anyone can log in as any number.
  return { ok: true, devCode: process.env.DEV_SHOW_OTP === "1" ? code : undefined };
}

/** Check the latest unused code for this phone. Marks it used on success. */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  if (!/^\d{4}$/.test(code)) return false;
  const [row] = await db
    .select()
    .from(schema.otpCodes)
    .where(and(eq(schema.otpCodes.phone, phone), isNull(schema.otpCodes.usedAt), gt(schema.otpCodes.expiresAt, new Date())))
    .orderBy(desc(schema.otpCodes.createdAt))
    .limit(1);
  if (!row || row.attempts >= MAX_ATTEMPTS) return false;

  const a = Buffer.from(row.codeHash, "hex");
  const b = Buffer.from(hash(phone, code), "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await db.update(schema.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(schema.otpCodes.id, row.id));
    return false;
  }
  await db.update(schema.otpCodes).set({ usedAt: new Date() }).where(eq(schema.otpCodes.id, row.id));
  return true;
}
