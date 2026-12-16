import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentPhone } from "./session";

/**
 * Who the logged-in phone is for the dashboard: the owner of a shop, or a
 * barber whose number a shop entered. Owners see everything in their shop;
 * barbers see and mark only their own bookings.
 */
export async function getStaffContext() {
  const phone = await currentPhone();
  if (!phone) return { phone: null, shop: null, barberId: null, isOwner: false } as const;
  const [owned] = await db.select().from(schema.shops).where(eq(schema.shops.ownerPhone, phone)).limit(1);
  if (owned) return { phone, shop: owned, barberId: null, isOwner: true } as const;
  const [asBarber] = await db
    .select({ shop: schema.shops, barberId: schema.barbers.id })
    .from(schema.barbers)
    .innerJoin(schema.shops, eq(schema.shops.id, schema.barbers.shopId))
    .where(eq(schema.barbers.phone, phone))
    .limit(1);
  if (asBarber) return { phone, shop: asBarber.shop, barberId: asBarber.barberId, isOwner: false } as const;
  return { phone, shop: null, barberId: null, isOwner: false } as const;
}
