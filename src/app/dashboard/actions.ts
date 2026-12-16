"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getStaffContext } from "@/lib/access";
import { currentPhone } from "@/lib/session";
import { normalizeAzPhone } from "@/lib/phone";
import { parseAzn } from "@/lib/money";
import { hhmmToMinutes } from "@/lib/time";
import { isRegion } from "@/lib/regions";
import { parseLatLng } from "@/lib/geo";
import { headers } from "next/headers";
import { getSmsProvider } from "@/lib/sms";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";

async function requireOwner() {
  const ctx = await getStaffContext();
  if (!ctx.phone) redirect("/login?next=/dashboard");
  if (!ctx.shop || !ctx.isOwner) throw new Error("forbidden");
  return { ...ctx, shop: ctx.shop };
}

function done(path = "/dashboard") {
  revalidatePath("/", "layout");
  redirect(path);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function slugify(name: string) {
  const map: Record<string, string> = { ə: "a", ı: "i", ö: "o", ü: "u", ş: "sh", ç: "ch", ğ: "g", x: "kh", c: "j", q: "g" };
  const cyr = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
  const lat = ["a","b","v","g","d","e","yo","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","kh","ts","ch","sh","sch","","y","","e","yu","ya"];
  return (
    name
      .toLowerCase()
      .replace(/[əıöüşçğxcq]/g, (ch) => map[ch] ?? ch)
      .replace(/[а-яё]/g, (ch) => lat[cyr.indexOf(ch)] ?? "")
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "shop"
  );
}

export type ShopFormState = { error?: "required" | "badInput" | "phone" | "location" | "locationRequired" } | undefined;

export async function createShopAction(_: ShopFormState, fd: FormData): Promise<ShopFormState> {
  const phone = await currentPhone();
  if (!phone) redirect("/login?next=/dashboard");
  const ctx = await getStaffContext();
  if (ctx.shop) redirect("/dashboard");

  const name = str(fd, "name").slice(0, 80);
  const city = str(fd, "city");
  if (!name || !isRegion(city) || !str(fd, "address")) return { error: "required" };
  const contact = str(fd, "phone") ? normalizeAzPhone(str(fd, "phone")) : phone;
  if (!contact) return { error: "phone" };
  const solo = str(fd, "team") === "solo";
  const ownName = str(fd, "ownName").slice(0, 60);
  if (solo && !ownName) return { error: "required" };
  const pin = parseLatLng(str(fd, "lat"), str(fd, "lng"));
  if (pin === "invalid") return { error: "location" };
  if (!pin || str(fd, "locationConfirmed") !== "on") return { error: "locationRequired" };

  const base = slugify(name);
  let slug = base;
  for (let i = 2; ; i++) {
    const [taken] = await db.select({ id: schema.shops.id }).from(schema.shops).where(eq(schema.shops.slug, slug));
    if (!taken) break;
    slug = `${base}-${i}`;
  }

  await db.transaction(async (tx) => {
    const [shop] = await tx
      .insert(schema.shops)
      .values({ slug, name, city, address: str(fd, "address").slice(0, 160), lat: pin.lat, lng: pin.lng, phone: contact, description: str(fd, "description").slice(0, 1000), ownerPhone: phone })
      .returning();
    // Sensible defaults so the page is bookable as soon as a service is added.
    await tx.insert(schema.workingHours).values(
      Array.from({ length: 7 }, (_, weekday) => ({ shopId: shop.id, weekday, openMin: 10 * 60, closeMin: 20 * 60, closed: weekday === 6 })),
    );
    // Working alone: the owner is the shop's barber, on their own number.
    if (solo) await tx.insert(schema.barbers).values({ shopId: shop.id, name: ownName, phone });
  });
  done("/dashboard");
}

export async function updateShopAction(_: ShopFormState, fd: FormData): Promise<ShopFormState> {
  const { shop } = await requireOwner();
  const name = str(fd, "name").slice(0, 80);
  const city = str(fd, "city");
  if (!name || !isRegion(city) || !str(fd, "address")) return { error: "required" };
  const contact = str(fd, "phone") ? normalizeAzPhone(str(fd, "phone")) : "";
  if (contact === null) return { error: "phone" };
  const pin = parseLatLng(str(fd, "lat"), str(fd, "lng"));
  if (pin === "invalid") return { error: "location" };
  if (!pin || str(fd, "locationConfirmed") !== "on") return { error: "locationRequired" };

  const mode = z.enum(["off", "fixed", "percent", "full"]).safeParse(str(fd, "depositMode"));
  if (!mode.success) return { error: "badInput" };
  let value = 0;
  if (mode.data === "fixed") {
    const q = parseAzn(str(fd, "depositValue"));
    if (q == null || q <= 0) return { error: "badInput" };
    value = q;
  } else if (mode.data === "percent") {
    const p = Number(str(fd, "depositValue"));
    if (!Number.isInteger(p) || p < 1 || p > 100) return { error: "badInput" };
    value = p;
  }

  const homeVisits = fd.get("homeVisits") === "on";
  let homeVisitFee = shop.homeVisitFee;
  let homeVisitTravelMin = shop.homeVisitTravelMin;
  if (homeVisits) {
    const fee = parseAzn(str(fd, "homeVisitFee"));
    const travel = Number(str(fd, "homeVisitTravelMin"));
    if (fee == null || fee < 0 || !Number.isInteger(travel) || travel < 0 || travel > 180) return { error: "badInput" };
    homeVisitFee = fee;
    homeVisitTravelMin = travel;
  }
  const homeVisitArea = homeVisits ? str(fd, "homeVisitArea").slice(0, 160) : shop.homeVisitArea;

  await db
    .update(schema.shops)
    .set({
      name,
      city,
      address: str(fd, "address").slice(0, 160),
      phone: contact || shop.ownerPhone,
      description: str(fd, "description").slice(0, 1000),
      depositMode: mode.data,
      depositValue: value,
      homeVisits,
      homeVisitFee,
      homeVisitTravelMin,
      homeVisitArea,
      lat: pin.lat,
      lng: pin.lng,
    })
    .where(eq(schema.shops.id, shop.id));
  done("/dashboard/settings?saved=1");
}

export async function addBarberAction(fd: FormData) {
  const { shop } = await requireOwner();
  const name = str(fd, "name").slice(0, 60);
  if (!name) return done("/dashboard/barbers");
  const phone = str(fd, "phone") ? normalizeAzPhone(str(fd, "phone")) : null;
  await db.insert(schema.barbers).values({ shopId: shop.id, name, phone });
  if (phone && phone !== shop.ownerPhone) {
    await sendBarberInvite(shop.name, phone);
    return done(`/dashboard/barbers?invited=${encodeURIComponent(phone)}`);
  }
  done("/dashboard/barbers");
}

/** The owner also cuts hair: add them as a barber on their own number. */
export async function addSelfAsBarberAction(fd: FormData) {
  const { shop, phone } = await requireOwner();
  const name = str(fd, "name").slice(0, 60);
  if (!name) return done("/dashboard/barbers");
  const [exists] = await db
    .select({ id: schema.barbers.id })
    .from(schema.barbers)
    .where(and(eq(schema.barbers.shopId, shop.id), eq(schema.barbers.phone, phone)));
  if (!exists) await db.insert(schema.barbers).values({ shopId: shop.id, name, phone });
  done("/dashboard/barbers");
}

export async function resendInviteAction(fd: FormData) {
  const { shop } = await requireOwner();
  const id = Number(fd.get("id"));
  const [barber] = await db
    .select()
    .from(schema.barbers)
    .where(and(eq(schema.barbers.id, id), eq(schema.barbers.shopId, shop.id)));
  if (!barber?.phone) return done("/dashboard/barbers");
  await sendBarberInvite(shop.name, barber.phone);
  done(`/dashboard/barbers?invited=${encodeURIComponent(barber.phone)}`);
}

/**
 * Text a newly added barber how to log in. Written in the owner's current
 * language. A failed SMS never blocks adding the barber.
 */
async function sendBarberInvite(shopName: string, phone: string) {
  const { t } = await getI18n();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "qaychi.az";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const base = process.env.NEXT_PUBLIC_SITE_URL || `${proto}://${host}`;
  try {
    await getSmsProvider().send(phone, fmt(t.dash.inviteSms, { shop: shopName, url: `${base}/login?as=shop` }));
  } catch (e) {
    console.error("barber invite SMS failed", e);
  }
}

export async function toggleBarberAction(fd: FormData) {
  const { shop } = await requireOwner();
  const id = Number(fd.get("id"));
  await db
    .update(schema.barbers)
    .set({ active: sql`not ${schema.barbers.active}` })
    .where(and(eq(schema.barbers.id, id), eq(schema.barbers.shopId, shop.id)));
  done("/dashboard/barbers");
}

/** Whether this barber takes home visits (only matters when the shop offers them). */
export async function toggleBarberHomeAction(fd: FormData) {
  const { shop } = await requireOwner();
  const id = Number(fd.get("id"));
  await db
    .update(schema.barbers)
    .set({ homeVisits: sql`not ${schema.barbers.homeVisits}` })
    .where(and(eq(schema.barbers.id, id), eq(schema.barbers.shopId, shop.id)));
  done("/dashboard/barbers");
}

export async function addServiceAction(fd: FormData) {
  const { shop } = await requireOwner();
  const name = str(fd, "name").slice(0, 80);
  const duration = Number(str(fd, "duration"));
  const price = parseAzn(str(fd, "price"));
  if (!name || !Number.isInteger(duration) || duration < 5 || duration > 480 || price == null) return done("/dashboard/services?error=1");
  await db.insert(schema.services).values({ shopId: shop.id, name, durationMin: duration, price });
  done("/dashboard/services");
}

export async function toggleServiceAction(fd: FormData) {
  const { shop } = await requireOwner();
  const id = Number(fd.get("id"));
  await db
    .update(schema.services)
    .set({ active: sql`not ${schema.services.active}` })
    .where(and(eq(schema.services.id, id), eq(schema.services.shopId, shop.id)));
  done("/dashboard/services");
}

export async function saveHoursAction(fd: FormData) {
  const { shop } = await requireOwner();
  const rows: (typeof schema.workingHours.$inferInsert)[] = [];
  for (let d = 0; d < 7; d++) {
    const closed = fd.get(`closed-${d}`) === "on";
    const open = hhmmToMinutes(str(fd, `open-${d}`)) ?? 600;
    const close = hhmmToMinutes(str(fd, `close-${d}`)) ?? 1200;
    rows.push({ shopId: shop.id, weekday: d, openMin: open, closeMin: close, closed: closed || close <= open });
  }
  await db.transaction(async (tx) => {
    await tx.delete(schema.workingHours).where(eq(schema.workingHours.shopId, shop.id));
    await tx.insert(schema.workingHours).values(rows);
  });
  done("/dashboard/hours?saved=1");
}

/** Owner or the booking's own barber marks a booking as came / no-show / cancelled. */
export async function setAppointmentStatusAction(fd: FormData) {
  const ctx = await getStaffContext();
  if (!ctx.phone || !ctx.shop) redirect("/login?next=/dashboard");
  const id = Number(fd.get("id"));
  const status = z.enum(["completed", "no_show", "cancelled", "booked"]).parse(fd.get("status"));
  const back = `/dashboard?date=${encodeURIComponent(str(fd, "date"))}`;

  const [appt] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.shopId, ctx.shop.id)));
  if (!appt || (!ctx.isOwner && appt.barberId !== ctx.barberId)) throw new Error("forbidden");

  await db.transaction(async (tx) => {
    await tx.update(schema.appointments).set({ status }).where(eq(schema.appointments.id, id));
    const wasNoShow = appt.status === "no_show";
    if (status === "no_show" && !wasNoShow) {
      await tx
        .insert(schema.customerFlags)
        .values({ shopId: appt.shopId, phone: appt.customerPhone, noShows: 1, flagged: true })
        .onConflictDoUpdate({
          target: [schema.customerFlags.shopId, schema.customerFlags.phone],
          set: { noShows: sql`${schema.customerFlags.noShows} + 1`, flagged: true, updatedAt: new Date() },
        });
    } else if (wasNoShow && status !== "no_show") {
      // Undoing a mistaken no-show takes one off the count.
      await tx
        .update(schema.customerFlags)
        .set({ noShows: sql`greatest(${schema.customerFlags.noShows} - 1, 0)`, flagged: sql`${schema.customerFlags.noShows} - 1 > 0`, updatedAt: new Date() })
        .where(and(eq(schema.customerFlags.shopId, appt.shopId), eq(schema.customerFlags.phone, appt.customerPhone)));
    }
  });
  done(back);
}

export async function unflagAction(fd: FormData) {
  const { shop } = await requireOwner();
  const phone = str(fd, "phone");
  await db
    .update(schema.customerFlags)
    .set({ flagged: false, updatedAt: new Date() })
    .where(and(eq(schema.customerFlags.shopId, shop.id), eq(schema.customerFlags.phone, phone)));
  done("/dashboard/settings");
}
