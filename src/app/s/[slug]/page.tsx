import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { BackLink } from "@/components/BackLink";
import { getI18n } from "@/lib/i18n/server";
import { regionName } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { formatAzPhone } from "@/lib/phone";
import { fmt } from "@/lib/i18n/format";
import { minutesToHhmm, bakuToday, weekdayOf } from "@/lib/time";
import { currentPhone } from "@/lib/session";
import { coverOf, listPhotos } from "@/lib/photo-query";
import { BookingWidget } from "./BookingWidget";
import { WorkGallery } from "./WorkGallery";
import { ShopMap } from "@/components/map/ShopMap";
import { directionsUrl, type DirectionsApp } from "@/lib/geo";

const APPS: { id: DirectionsApp; name: string }[] = [
  { id: "google", name: "Google Maps" },
  { id: "waze", name: "Waze" },
  { id: "yandex", name: "Yandex Maps" },
];

async function loadShop(slug: string) {
  const [shop] = await db.select().from(schema.shops).where(eq(schema.shops.slug, slug));
  return shop;
}

export async function generateMetadata({ params }: PageProps<"/s/[slug]">): Promise<Metadata> {
  const shop = await loadShop((await params).slug);
  return { title: shop?.name ?? "404" };
}

export default async function ShopPage({ params }: PageProps<"/s/[slug]">) {
  const shop = await loadShop((await params).slug);
  if (!shop) notFound();
  const { locale, t } = await getI18n();

  const [services, barbers, hours, phone, allPhotos] = await Promise.all([
    db.select().from(schema.services).where(and(eq(schema.services.shopId, shop.id), eq(schema.services.active, true))).orderBy(asc(schema.services.price)),
    db.select({ id: schema.barbers.id, name: schema.barbers.name, homeVisits: schema.barbers.homeVisits }).from(schema.barbers).where(and(eq(schema.barbers.shopId, shop.id), eq(schema.barbers.active, true))).orderBy(asc(schema.barbers.id)),
    db.select().from(schema.workingHours).where(eq(schema.workingHours.shopId, shop.id)).orderBy(asc(schema.workingHours.weekday)),
    currentPhone(),
    listPhotos(shop.id),
  ]);
  // Hide the work of barbers who no longer take bookings here.
  const photos = allPhotos.filter((p) => p.barberId === null || barbers.some((b) => b.id === p.barberId));

  const todayHours = hours.find((x) => x.weekday === weekdayOf(bakuToday()));

  const open = todayHours && !todayHours.closed;
  const bookable = services.length > 0 && barbers.length > 0;
  // Home visits show only when the shop offers them and at least one barber goes.
  const homeVisits = shop.homeVisits && barbers.some((b) => b.homeVisits);
  const place = `${regionName(shop.city, locale)}${shop.address ? `, ${shop.address}` : ""}`;
  const pinned = shop.lat != null && shop.lng != null;
  const cover = coverOf(shop.coverPath);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_440px] lg:grid-rows-[auto_1fr]">
      <header>
        <div className="-mt-3 mb-3 sm:-mt-5 sm:mb-4">
          <BackLink label={t.common.back} />
        </div>
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element -- already sized picture from our storage
          <img
            src={cover.src}
            alt={shop.name}
            width={shop.coverWidth ?? undefined}
            height={shop.coverHeight ?? undefined}
            className="mb-3 aspect-[16/9] w-full rounded-[28px] bg-wash object-cover"
          />
        )}
        <div className="rounded-[28px] bg-accent px-6 py-8 text-paper sm:px-10 sm:py-10">
          <h1 className="font-display text-[2.25rem] leading-[1.06] text-balance sm:text-[3rem]">{shop.name}</h1>
          <p className="mt-3 text-[17px] text-on-accent">
            {pinned ? (
              <a href="#location" className="underline decoration-on-accent/40 underline-offset-4 hover:text-paper">{place}</a>
            ) : (
              place
            )}
          </p>
          <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px] font-semibold">
            <span className={`rounded-xl px-3 py-1.5 ${open ? "bg-brass text-accent" : "bg-accent-2 text-on-accent"}`}>
              {t.dash.today}: {open ? `${minutesToHhmm(todayHours.openMin)}–${minutesToHhmm(todayHours.closeMin)}` : t.shop.closed}
            </span>
            {shop.phone && <a href={`tel:${shop.phone}`} className="underline decoration-brass/60 underline-offset-4 hover:text-brass">{formatAzPhone(shop.phone)}</a>}
          </p>
        </div>
        {homeVisits && (
          <div className="mt-6 max-w-prose rounded-2xl bg-card p-5">
            <p className="font-bold">{t.shop.homeVisits}</p>
            <p className="mt-1 text-[15px] leading-relaxed text-muted">
              {fmt(t.shop.homeVisitsText, { fee: formatAzn(shop.homeVisitFee) })}
              {shop.homeVisitArea && <span className="block">{fmt(t.shop.homeArea, { area: shop.homeVisitArea })}</span>}
            </p>
          </div>
        )}
        {shop.description && <p className="mt-6 max-w-prose whitespace-pre-line text-[17px] leading-relaxed">{shop.description}</p>}
      </header>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {bookable ? (
          <BookingWidget
            t={t}
            locale={locale}
            shop={{ id: shop.id, name: shop.name }}
            home={homeVisits ? { fee: shop.homeVisitFee, area: shop.homeVisitArea } : null}
            services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price }))}
            barbers={barbers}
            closedWeekdays={t.weekdays.map((_, i) => i).filter((i) => { const h = hours.find((x) => x.weekday === i); return !h || h.closed; })}
            today={bakuToday()}
            loggedIn={!!phone}
          />
        ) : (
          <section>
            <h2 className="section-title mb-4">{t.shop.services}</h2>
            {services.length === 0 ? (
              <p className="rounded-3xl bg-card p-5 text-muted">{t.shop.noServices}</p>
            ) : (
              <ul className="rounded-3xl bg-card px-5">
                {services.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-4 border-b border-line py-4 last:border-0">
                    <div>
                      <div className="font-semibold">{s.name}</div>
                      <div className="text-sm text-muted">{s.durationMin} {t.common.minutes}</div>
                    </div>
                    <div>{formatAzn(s.price)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>

      <div className="space-y-12">
        {photos.length > 0 && <WorkGallery t={t} shopName={shop.name} photos={photos} barbers={barbers} />}

        {barbers.length > 0 && (
          <section>
            <h2 className="section-title">{t.shop.barbers}</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {barbers.map((b) => (
                <li key={b.id} className="flex items-center gap-2.5 rounded-2xl bg-card py-1.5 pl-1.5 pr-4 font-semibold">
                  <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">{b.name.trim()[0]?.toLocaleUpperCase()}</span>
                  {b.name}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="max-w-md">
          <h2 className="section-title mb-4">{t.shop.hours}</h2>
          <ul className="rounded-3xl bg-card px-5">
            {t.weekdays.map((day, i) => {
              const h = hours.find((x) => x.weekday === i);
              const isToday = weekdayOf(bakuToday()) === i;
              return (
                <li key={i} aria-current={isToday ? "date" : undefined} className={`flex justify-between border-b border-line py-3 last:border-0 ${isToday ? "font-bold text-accent" : ""}`}>
                  <span>{day}</span>
                  <span className={`tabular-nums ${!h || h.closed ? "font-normal text-muted" : ""}`}>
                    {!h || h.closed ? t.shop.closed : `${minutesToHhmm(h.openMin)} – ${minutesToHhmm(h.closeMin)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {pinned && (
          <section id="location">
            <h2 className="section-title mb-4">{t.shop.location}</h2>
            <ShopMap lat={shop.lat!} lng={shop.lng!} label={fmt(t.shop.mapLabel, { x: shop.name })} strings={t.map} />
            <p className="mt-4 text-[17px]">{place}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm text-muted">{t.shop.directions}</span>
              {APPS.map((a) => (
                <a key={a.id} href={directionsUrl(a.id, shop.lat!, shop.lng!)} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">
                  {a.id === "yandex" && locale === "ru" ? "Яндекс Карты" : a.name}
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
