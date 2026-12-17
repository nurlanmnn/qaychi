import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getStaffContext } from "@/lib/access";
import { getI18n } from "@/lib/i18n/server";
import { coverOf, listPhotos, type PhotoView } from "@/lib/photo-query";
import { MAX_PHOTOS_PER_BARBER } from "@/lib/photos";
import { deletePhotoAction } from "../photo-actions";
import { PhotoUploader } from "./PhotoUploader";
import { CoverUploader } from "./CoverUploader";
import type { Dict } from "@/lib/i18n/az";

function Grid({ photos, t }: { photos: PhotoView[]; t: Dict }) {
  if (photos.length === 0) return <p className="border-t border-line pt-4 text-muted">{t.photos.empty}</p>;
  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {photos.map((p) => (
        <li key={p.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-wash">
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized thumbnails from our storage */}
          <img src={p.thumb} alt="" loading="lazy" className="size-full object-cover" />
          <form action={deletePhotoAction} className="absolute top-2 right-2">
            <input type="hidden" name="id" value={p.id} />
            <button
              aria-label={t.photos.delete}
              title={t.photos.delete}
              className="press flex size-9 items-center justify-center rounded-full bg-white/90 text-ink hover:bg-white hover:text-bad sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

export default async function PhotosPage() {
  const ctx = await getStaffContext();
  if (!ctx.phone) redirect("/login?next=/dashboard/photos");
  if (!ctx.shop) redirect("/dashboard");
  const { t } = await getI18n();
  const shop = ctx.shop;

  if (!ctx.isOwner) {
    const photos = ctx.barberId ? await listPhotos(shop.id, ctx.barberId) : [];
    return (
      <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_360px] md:gap-16">
        <div className="space-y-6">
          <p className="max-w-prose leading-relaxed text-muted">{t.photos.introBarber}</p>
          <Grid photos={photos} t={t} />
        </div>
        <div className="self-start md:sticky md:top-28">
          <PhotoUploader t={t} choices={null} max={MAX_PHOTOS_PER_BARBER} />
        </div>
      </div>
    );
  }

  const [[row], barbers, photos] = await Promise.all([
    db.select({ coverPath: schema.shops.coverPath }).from(schema.shops).where(eq(schema.shops.id, shop.id)),
    db.select({ id: schema.barbers.id, name: schema.barbers.name, active: schema.barbers.active }).from(schema.barbers).where(eq(schema.barbers.shopId, shop.id)).orderBy(asc(schema.barbers.id)),
    listPhotos(shop.id),
  ]);
  const groups = [
    ...barbers.filter((b) => b.active || photos.some((p) => p.barberId === b.id)).map((b) => ({ id: b.id as number | null, name: b.name })),
    { id: null, name: t.photos.shopWide },
  ];
  const choices = [...barbers.filter((b) => b.active).map((b) => ({ id: b.id as number | null, name: b.name })), { id: null, name: t.photos.shopWide }];

  return (
    <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_360px] md:gap-16">
      <div className="space-y-12">
        <CoverUploader t={t} thumb={coverOf(row?.coverPath ?? null)?.thumb ?? null} />
        <p className="max-w-prose border-t border-line pt-10 leading-relaxed text-muted">{t.photos.intro}</p>
        {groups.map((g) => {
          const mine = photos.filter((p) => p.barberId === g.id);
          if (g.id === null && mine.length === 0 && barbers.length > 0) return null;
          return (
            <section key={g.id ?? "shop"}>
              <h2 className="section-title mb-4">
                {g.name} <span className="font-sans text-base text-muted tabular-nums">{mine.length}</span>
              </h2>
              <Grid photos={mine} t={t} />
            </section>
          );
        })}
      </div>
      <div className="self-start md:sticky md:top-28">
        <PhotoUploader t={t} choices={choices} max={MAX_PHOTOS_PER_BARBER} />
      </div>
    </div>
  );
}
