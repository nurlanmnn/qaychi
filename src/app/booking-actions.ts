"use server";

import { z } from "zod";
import { currentPhone } from "@/lib/session";
import { getAvailability, createAppointment, expireUnpaid } from "@/lib/booking";
import { startDepositPayment } from "@/lib/payments";
import { isValidDate } from "@/lib/time";

const slotInput = z.object({
  shopId: z.number().int().positive(),
  serviceId: z.number().int().positive(),
  barberId: z.number().int().positive().nullable(),
  date: z.string().refine(isValidDate),
  atHome: z.boolean().optional(),
});

export async function getSlotsAction(input: z.infer<typeof slotInput>): Promise<number[]> {
  const parsed = slotInput.safeParse(input);
  if (!parsed.success) return [];
  const { shopId, serviceId, barberId, date, atHome } = parsed.data;
  const avail = await getAvailability(shopId, date, serviceId, barberId, !!atHome);
  return [...avail.keys()];
}

const bookInput = slotInput.extend({
  startMin: z.number().int().min(0).max(24 * 60),
  name: z.string().trim().max(80),
  address: z.string().trim().max(200).optional(),
});

export type BookActionResult =
  | { ok: true; appointmentId: number; payUrl?: string; depositAmount: number }
  | { ok: false; error: "slotTaken" | "badInput" | "login" };

export async function bookAction(input: z.infer<typeof bookInput>): Promise<BookActionResult> {
  const phone = await currentPhone();
  if (!phone) return { ok: false, error: "login" };
  const parsed = bookInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "badInput" };
  await expireUnpaid();
  const res = await createAppointment({ ...parsed.data, phone });
  if (!res.ok) return res;
  const payUrl = res.depositAmount > 0 ? await startDepositPayment(res.appointmentId) : undefined;
  return { ok: true, appointmentId: res.appointmentId, depositAmount: res.depositAmount, payUrl };
}
