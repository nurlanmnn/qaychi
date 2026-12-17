"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { getStaffContext } from "@/lib/access";
import { putPhoto, removePhotos } from "@/lib/storage";
import { MAX_PHOTOS_PER_BARBER, MAX_PHOTO_BYTES, clampSide, fullFile, isJpeg, newPhotoKey, thumbFile } from "@/lib/photos";

export type PhotoResult = { ok: true } | { ok: false; error: "forbidden" | "badFile" | "tooMany" | "failed" };

/**
 * Who a photo is for: an owner may post for any barber of the shop or for the
 * shop as a whole (barberId null); a barber only for themselves.
 */
async function resolveTarget(raw: FormDataEntryValue | null) {
  const ctx = await getStaffContext();
  if (!ctx.phone || !ctx.shop) return null;
  if (!ctx.isOwner) return ctx.barberId ? { shop: ctx.shop, barberId: ctx.barberId } : null;
  const id = Number(raw);
  if (!raw || !id) return { shop: ctx.shop, barberId: null };
  const [b] = await db
    .select({ id: schema.barbers.id })
    .from(schema.barbers)
    .where(and(eq(schema.barbers.id, id), eq(schema.barbers.shopId, ctx.shop.id)));
  return b ? { shop: ctx.shop, barberId: b.id } : null;
}

async function bytesOf(v: FormDataEntryValue | null) {
  if (!(v instanceof Blob) || v.size === 0 || v.size > MAX_PHOTO_BYTES) return null;
  const bytes = new Uint8Array(await v.arrayBuffer());
  return isJpeg(bytes) ? bytes : null;
}

/** One photo per call: the browser has already shrunk it to a full JPEG and a thumbnail. */
export async function uploadPhotoAction(fd: FormData): Promise<PhotoResult> {
  const target = await resolveTarget(fd.get("barberId"));
  if (!target) return { ok: false, error: "forbidden" };

  const [full, thumb] = await Promise.all([bytesOf(fd.get("full")), bytesOf(fd.get("thumb"))]);
  if (!full || !thumb) return { ok: false, error: "badFile" };

  const whose = target.barberId == null ? isNull(schema.workPhotos.barberId) : eq(schema.workPhotos.barberId, target.barberId);
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.workPhotos)
    .where(and(eq(schema.workPhotos.shopId, target.shop.id), whose));
  if (n >= MAX_PHOTOS_PER_BARBER) return { ok: false, error: "tooMany" };

  const key = newPhotoKey(target.shop.id, randomBytes(16).toString("hex"));
  try {
    await Promise.all([putPhoto(fullFile(key), full), putPhoto(thumbFile(key), thumb)]);
  } catch (e) {
    console.error(e);
    await removePhotos([fullFile(key), thumbFile(key)]);
    return { ok: false, error: "failed" };
  }
  await db.insert(schema.workPhotos).values({
    shopId: target.shop.id,
    barberId: target.barberId,
    path: key,
    width: clampSide(fd.get("width")),
    height: clampSide(fd.get("height")),
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deletePhotoAction(fd: FormData) {
  const ctx = await getStaffContext();
  if (!ctx.phone || !ctx.shop) throw new Error("forbidden");
  const id = Number(fd.get("id"));
  const [photo] = await db
    .select()
    .from(schema.workPhotos)
    .where(and(eq(schema.workPhotos.id, id), eq(schema.workPhotos.shopId, ctx.shop.id)));
  if (!photo) return;
  if (!ctx.isOwner && photo.barberId !== ctx.barberId) throw new Error("forbidden");
  await db.delete(schema.workPhotos).where(eq(schema.workPhotos.id, photo.id));
  await removePhotos([fullFile(photo.path), thumbFile(photo.path)]);
  revalidatePath("/", "layout");
}

/** The shop's cover photo: owners only, one per shop, kept apart from the work photos. */
export async function uploadCoverAction(fd: FormData): Promise<PhotoResult> {
  const ctx = await getStaffContext();
  if (!ctx.phone || !ctx.shop || !ctx.isOwner) return { ok: false, error: "forbidden" };
  const [full, thumb] = await Promise.all([bytesOf(fd.get("full")), bytesOf(fd.get("thumb"))]);
  if (!full || !thumb) return { ok: false, error: "badFile" };

  const key = newPhotoKey(ctx.shop.id, randomBytes(16).toString("hex"));
  try {
    await Promise.all([putPhoto(fullFile(key), full), putPhoto(thumbFile(key), thumb)]);
  } catch (e) {
    console.error(e);
    await removePhotos([fullFile(key), thumbFile(key)]);
    return { ok: false, error: "failed" };
  }
  const [old] = await db.select({ path: schema.shops.coverPath }).from(schema.shops).where(eq(schema.shops.id, ctx.shop.id));
  await db
    .update(schema.shops)
    .set({ coverPath: key, coverWidth: clampSide(fd.get("width")), coverHeight: clampSide(fd.get("height")) })
    .where(eq(schema.shops.id, ctx.shop.id));
  if (old?.path) await removePhotos([fullFile(old.path), thumbFile(old.path)]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeCoverAction() {
  const ctx = await getStaffContext();
  if (!ctx.phone || !ctx.shop || !ctx.isOwner) throw new Error("forbidden");
  const [old] = await db.select({ path: schema.shops.coverPath }).from(schema.shops).where(eq(schema.shops.id, ctx.shop.id));
  await db.update(schema.shops).set({ coverPath: null, coverWidth: null, coverHeight: null }).where(eq(schema.shops.id, ctx.shop.id));
  if (old?.path) await removePhotos([fullFile(old.path), thumbFile(old.path)]);
  revalidatePath("/", "layout");
}
