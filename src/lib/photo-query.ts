import "server-only";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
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

/** Each shop's newest work photo as a thumbnail, for the shop cards on the home page. */
export async function coverThumbs(shopIds: number[]): Promise<Map<number, string>> {
  if (shopIds.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([schema.workPhotos.shopId], { shopId: schema.workPhotos.shopId, path: schema.workPhotos.path })
    .from(schema.workPhotos)
    .where(inArray(schema.workPhotos.shopId, shopIds))
    .orderBy(schema.workPhotos.shopId, desc(schema.workPhotos.createdAt), desc(schema.workPhotos.id));
  return new Map(rows.map((r) => [r.shopId, photoUrl(thumbFile(r.path))]));
}
