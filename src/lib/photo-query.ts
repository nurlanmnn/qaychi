import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { photoUrl } from "./storage";
import { fullFile, thumbFile } from "./photos";

export type PhotoView = { id: number; barberId: number | null; src: string; thumb: string; width: number; height: number };

/** A shop's work photos, newest first; pass a barber id for just that barber's (null: shop-wide only). */
export async function listPhotos(shopId: number, barberId?: number | null): Promise<PhotoView[]> {
  const where =
    barberId === undefined
      ? eq(schema.workPhotos.shopId, shopId)
      : and(eq(schema.workPhotos.shopId, shopId), barberId === null ? isNull(schema.workPhotos.barberId) : eq(schema.workPhotos.barberId, barberId));
  const rows = await db.select().from(schema.workPhotos).where(where).orderBy(desc(schema.workPhotos.createdAt), desc(schema.workPhotos.id));
  return rows.map((p) => ({
    id: p.id,
    barberId: p.barberId,
    src: photoUrl(fullFile(p.path)),
    thumb: photoUrl(thumbFile(p.path)),
    width: p.width,
    height: p.height,
  }));
}

/** Address of a shop's cover photo (full size and thumbnail), or null when it has none. */
export function coverOf(path: string | null) {
  return path ? { src: photoUrl(fullFile(path)), thumb: photoUrl(thumbFile(path)) } : null;
}

/**
 * Thumbnails for the shop cards on the home page: the shop's own cover photo,
 * or, when it has none yet, its newest work photo.
 */
export async function coverThumbs(shopIds: number[]): Promise<Map<number, string>> {
  if (shopIds.length === 0) return new Map();
  const [covers, latest] = await Promise.all([
    db
      .select({ id: schema.shops.id, path: schema.shops.coverPath })
      .from(schema.shops)
      .where(and(inArray(schema.shops.id, shopIds), isNotNull(schema.shops.coverPath))),
    db
      .selectDistinctOn([schema.workPhotos.shopId], { shopId: schema.workPhotos.shopId, path: schema.workPhotos.path })
      .from(schema.workPhotos)
      .where(inArray(schema.workPhotos.shopId, shopIds))
      .orderBy(schema.workPhotos.shopId, desc(schema.workPhotos.createdAt), desc(schema.workPhotos.id)),
  ]);
  const out = new Map(latest.map((r) => [r.shopId, photoUrl(thumbFile(r.path))]));
  for (const c of covers) if (c.path) out.set(c.id, photoUrl(thumbFile(c.path)));
  return out;
}
