import "server-only";
import { and, eq, inArray, lt, or, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { bakuToUtc, bakuToday, utcToBaku, weekdayOf, addDays } from "./time";
import { freeStarts, depositFor, type Interval } from "./slots";

export const PAYMENT_HOLD_MIN = 15;
export const BOOKING_HORIZON_DAYS = 30;

/** Appointment statuses that occupy a barber's time. */
function occupying() {
  const holdCutoff = new Date(Date.now() - PAYMENT_HOLD_MIN * 60_000);
  return or(
    inArray(schema.appointments.status, ["booked", "completed", "no_show"]),
    and(eq(schema.appointments.status, "pending_payment"), gt(schema.appointments.createdAt, holdCutoff)),
  );
}

async function busyByBarber(barberIds: number[], date: string): Promise<Map<number, Interval[]>> {
  const map = new Map<number, Interval[]>(barberIds.map((id) => [id, []]));
  if (barberIds.length === 0) return map;
  const dayStart = bakuToUtc(date, 0);
  const dayEnd = bakuToUtc(addDays(date, 1), 0);
  const rows = await db
    .select({ barberId: schema.appointments.barberId, startsAt: schema.appointments.startsAt, endsAt: schema.appointments.endsAt })
    .from(schema.appointments)
    .where(
      and(
        inArray(schema.appointments.barberId, barberIds),
        lt(schema.appointments.startsAt, dayEnd),
        gt(schema.appointments.endsAt, dayStart),
        occupying(),
      ),
    );
  for (const r of rows) {
    const s = utcToBaku(r.startsAt);
    const e = utcToBaku(r.endsAt);
    map.get(r.barberId)!.push({ start: s.date < date ? 0 : s.minutes, end: e.date > date ? 24 * 60 : e.minutes });
  }
  return map;
}

function inHorizon(date: string) {
  const today = bakuToday();
  return date >= today && date <= addDays(today, BOOKING_HORIZON_DAYS);
}

/**
 * Free start times for a service on a Baku date. With barberId null, a time
 * is free if any active barber is free; the map says which barbers are.
 */
export async function getAvailability(shopId: number, date: string, serviceId: number, barberId: number | null) {
  if (!inHorizon(date)) return new Map<number, number[]>();
  const [service] = await db
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.id, serviceId), eq(schema.services.shopId, shopId), eq(schema.services.active, true)));
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, shopId));
  if (!service || !shop) return new Map<number, number[]>();

  const barberRows = await db
    .select({ id: schema.barbers.id })
    .from(schema.barbers)
    .where(
      and(
        eq(schema.barbers.shopId, shopId),
        eq(schema.barbers.active, true),
        barberId ? eq(schema.barbers.id, barberId) : undefined,
      ),
    );
  const ids = barberRows.map((b) => b.id);
  const [hours] = await db
    .select()
    .from(schema.workingHours)
    .where(and(eq(schema.workingHours.shopId, shopId), eq(schema.workingHours.weekday, weekdayOf(date))));

  const now = utcToBaku(new Date());
  const notBefore = date === now.date ? now.minutes + 15 : 0; // leave 15 min to get there
  const busy = await busyByBarber(ids, date);

  const slots = new Map<number, number[]>(); // start minute -> barber ids
  for (const id of ids) {
    for (const s of freeStarts(hours, service.durationMin, shop.slotStepMin, busy.get(id) ?? [], notBefore)) {
      slots.set(s, [...(slots.get(s) ?? []), id]);
    }
  }
  return new Map([...slots.entries()].sort((a, b) => a[0] - b[0]));
}

export async function isFlagged(shopId: number, phone: string) {
  const [f] = await db
    .select()
    .from(schema.customerFlags)
    .where(and(eq(schema.customerFlags.shopId, shopId), eq(schema.customerFlags.phone, phone)));
  return !!f?.flagged;
}

export type BookResult =
  | { ok: true; appointmentId: number; depositAmount: number }
  | { ok: false; error: "slotTaken" | "badInput" };

/**
 * Book a time. Re-checks availability inside a transaction with a per-barber
 * lock, so two people can't take the same slot at once.
 */
export async function createAppointment(input: {
  shopId: number;
  serviceId: number;
  barberId: number | null;
  date: string;
  startMin: number;
  phone: string;
  name: string;
}): Promise<BookResult> {
  const avail = await getAvailability(input.shopId, input.date, input.serviceId, input.barberId);
  const candidates = avail.get(input.startMin);
  if (!candidates?.length) return { ok: false, error: "slotTaken" };

  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, input.shopId));
  const [service] = await db.select().from(schema.services).where(eq(schema.services.id, input.serviceId));
  if (!shop || !service) return { ok: false, error: "badInput" };

  const flagged = await isFlagged(shop.id, input.phone);
  const deposit = flagged ? depositFor(shop.depositMode, shop.depositValue, service.price) : 0;
  const startsAt = bakuToUtc(input.date, input.startMin);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);

  for (const barberId of candidates) {
    const id = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${barberId})`);
      const clash = await tx
        .select({ id: schema.appointments.id })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.barberId, barberId),
            lt(schema.appointments.startsAt, endsAt),
            gt(schema.appointments.endsAt, startsAt),
            occupying(),
          ),
        )
        .limit(1);
      if (clash.length) return null;
      const [row] = await tx
        .insert(schema.appointments)
        .values({
          shopId: shop.id,
          barberId,
          serviceId: service.id,
          customerPhone: input.phone,
          customerName: input.name.slice(0, 80),
          startsAt,
          endsAt,
          price: service.price,
          status: deposit > 0 ? "pending_payment" : "booked",
          depositAmount: deposit,
        })
        .returning({ id: schema.appointments.id });
      return row.id;
    });
    if (id) return { ok: true, appointmentId: id, depositAmount: deposit };
  }
  return { ok: false, error: "slotTaken" };
}

/** Release unpaid holds that are past their payment window. */
export async function expireUnpaid() {
  const cutoff = new Date(Date.now() - PAYMENT_HOLD_MIN * 60_000);
  await db
    .update(schema.appointments)
    .set({ status: "cancelled" })
    .where(and(eq(schema.appointments.status, "pending_payment"), lt(schema.appointments.createdAt, cutoff)));
}


export function isHoldExpired(createdAt: Date) {
  return createdAt.getTime() < Date.now() - PAYMENT_HOLD_MIN * 60_000;
}
