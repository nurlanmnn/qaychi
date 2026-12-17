import "server-only";
import { and, eq, inArray, lt, or, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { bakuToUtc, bakuToday, utcToBaku, weekdayOf, addDays } from "./time";
import { freeStarts, freeHomeStarts, busyInterval, depositFor, type Interval } from "./slots";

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

/** Busy time per barber on a Baku date. Home visits also block `travelMin` before and after. */
async function busyByBarber(barberIds: number[], date: string, travelMin: number): Promise<Map<number, Interval[]>> {
  const map = new Map<number, Interval[]>(barberIds.map((id) => [id, []]));
  if (barberIds.length === 0) return map;
  const pad = travelMin * 60_000;
  const dayStart = new Date(bakuToUtc(date, 0).getTime() - pad);
  const dayEnd = new Date(bakuToUtc(addDays(date, 1), 0).getTime() + pad);
  const rows = await db
    .select({
      barberId: schema.appointments.barberId,
      startsAt: schema.appointments.startsAt,
      endsAt: schema.appointments.endsAt,
      atHome: schema.appointments.atHome,
    })
    .from(schema.appointments)
    .where(
      and(
        inArray(schema.appointments.barberId, barberIds),
        lt(schema.appointments.startsAt, dayEnd),
        gt(schema.appointments.endsAt, dayStart),
        occupying(),
      ),
    );
  const dayStartMs = bakuToUtc(date, 0).getTime();
  for (const r of rows) {
    // Minutes from this day's Baku midnight; may be negative or past 24h for bookings near midnight.
    const s = Math.round((r.startsAt.getTime() - dayStartMs) / 60_000);
    const e = Math.round((r.endsAt.getTime() - dayStartMs) / 60_000);
    map.get(r.barberId)!.push(busyInterval(s, e, r.atHome, travelMin));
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
 * With atHome, only barbers who take home visits count, and the travel time
 * there and back must be free too.
 */
export async function getAvailability(shopId: number, date: string, serviceId: number, barberId: number | null, atHome = false) {
  if (!inHorizon(date)) return new Map<number, number[]>();
  const [service] = await db
    .select()
    .from(schema.services)
    .where(and(eq(schema.services.id, serviceId), eq(schema.services.shopId, shopId), eq(schema.services.active, true)));
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, shopId));
  if (!service || !shop) return new Map<number, number[]>();
  if (atHome && !shop.homeVisits) return new Map<number, number[]>();

  const barberRows = await db
    .select({ id: schema.barbers.id })
    .from(schema.barbers)
    .where(
      and(
        eq(schema.barbers.shopId, shopId),
        eq(schema.barbers.active, true),
        barberId ? eq(schema.barbers.id, barberId) : undefined,
        atHome ? eq(schema.barbers.homeVisits, true) : undefined,
      ),
    );
  const ids = barberRows.map((b) => b.id);
  const [hours] = await db
    .select()
    .from(schema.workingHours)
    .where(and(eq(schema.workingHours.shopId, shopId), eq(schema.workingHours.weekday, weekdayOf(date))));

  const now = utcToBaku(new Date());
  const notBefore = date === now.date ? now.minutes + 15 : 0; // leave 15 min to get there
  const travel = shop.homeVisitTravelMin;
  const busy = await busyByBarber(ids, date, travel);

  const slots = new Map<number, number[]>(); // start minute -> barber ids
  for (const id of ids) {
    const free = atHome
      ? freeHomeStarts(hours, service.durationMin, shop.slotStepMin, busy.get(id) ?? [], travel, notBefore)
      : freeStarts(hours, service.durationMin, shop.slotStepMin, busy.get(id) ?? [], notBefore);
    for (const s of free) {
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
  atHome?: boolean;
  address?: string;
}): Promise<BookResult> {
  const atHome = !!input.atHome;
  const address = (input.address ?? "").trim().slice(0, 200);
  if (atHome && address.length < 5) return { ok: false, error: "badInput" };
  const avail = await getAvailability(input.shopId, input.date, input.serviceId, input.barberId, atHome);
  const candidates = avail.get(input.startMin);
  if (!candidates?.length) return { ok: false, error: "slotTaken" };

  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.id, input.shopId));
  const [service] = await db.select().from(schema.services).where(eq(schema.services.id, input.serviceId));
  if (!shop || !service) return { ok: false, error: "badInput" };

  const fee = atHome ? shop.homeVisitFee : 0;
  const flagged = await isFlagged(shop.id, input.phone);
  const deposit = flagged ? depositFor(shop.depositMode, shop.depositValue, service.price + fee) : 0;
  const startsAt = bakuToUtc(input.date, input.startMin);
  const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
  // Any booking within travel time of a home visit (this one or an existing one) may clash.
  const travelMs = shop.homeVisitTravelMin * 60_000;
  const mine = busyInterval(startsAt.getTime(), endsAt.getTime(), atHome, travelMs);

  for (const barberId of candidates) {
    const id = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${barberId})`);
      const near = await tx
        .select({ startsAt: schema.appointments.startsAt, endsAt: schema.appointments.endsAt, atHome: schema.appointments.atHome })
        .from(schema.appointments)
        .where(
          and(
            eq(schema.appointments.barberId, barberId),
            lt(schema.appointments.startsAt, new Date(mine.end + travelMs)),
            gt(schema.appointments.endsAt, new Date(mine.start - travelMs)),
            occupying(),
          ),
        );
      const clash = near.some((a) => {
        const b = busyInterval(a.startsAt.getTime(), a.endsAt.getTime(), a.atHome, travelMs);
        return b.start < mine.end && mine.start < b.end;
      });
      if (clash) return null;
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
          atHome,
          homeAddress: atHome ? address : "",
          homeVisitFee: fee,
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

/**
 * The next free start times today (Baku) for each shop, for its cheapest
 * active service with any active barber, in the shop. A handful of queries
 * however many shops are asked for, so the home page can show them on every card.
 */
export async function todayFreeStarts(shopIds: number[], limit = 3): Promise<Map<number, number[]>> {
  const out = new Map<number, number[]>();
  if (shopIds.length === 0) return out;
  const date = bakuToday();
  const now = utcToBaku(new Date());
  const notBefore = now.minutes + 15;

  const [services, shops, barbers, hours] = await Promise.all([
    db
      .selectDistinctOn([schema.services.shopId], { shopId: schema.services.shopId, durationMin: schema.services.durationMin })
      .from(schema.services)
      .where(and(inArray(schema.services.shopId, shopIds), eq(schema.services.active, true)))
      .orderBy(schema.services.shopId, schema.services.price, schema.services.id),
    db
      .select({ id: schema.shops.id, step: schema.shops.slotStepMin, travel: schema.shops.homeVisitTravelMin })
      .from(schema.shops)
      .where(inArray(schema.shops.id, shopIds)),
    db
      .select({ id: schema.barbers.id, shopId: schema.barbers.shopId })
      .from(schema.barbers)
      .where(and(inArray(schema.barbers.shopId, shopIds), eq(schema.barbers.active, true))),
    db
      .select()
      .from(schema.workingHours)
      .where(and(inArray(schema.workingHours.shopId, shopIds), eq(schema.workingHours.weekday, weekdayOf(date)))),
  ]);

  // Busy time depends on each shop's travel time for home visits; shops share few values.
  const shopById = new Map(shops.map((s) => [s.id, s]));
  const byTravel = new Map<number, number[]>();
  for (const b of barbers) {
    const travel = shopById.get(b.shopId)?.travel ?? 0;
    byTravel.set(travel, [...(byTravel.get(travel) ?? []), b.id]);
  }
  const busy = new Map<number, Interval[]>();
  for (const [travel, ids] of byTravel) {
    for (const [id, list] of await busyByBarber(ids, date, travel)) busy.set(id, list);
  }

  const duration = new Map(services.map((s) => [s.shopId, s.durationMin]));
  const dayHours = new Map(hours.map((h) => [h.shopId, h]));
  for (const id of shopIds) {
    const shop = shopById.get(id);
    const len = duration.get(id);
    if (!shop || !len) continue;
    const starts = new Set<number>();
    for (const b of barbers) {
      if (b.shopId !== id) continue;
      for (const s of freeStarts(dayHours.get(id), len, shop.step, busy.get(b.id) ?? [], notBefore)) starts.add(s);
    }
    out.set(id, [...starts].sort((a, b) => a - b).slice(0, limit));
  }
  return out;
}
