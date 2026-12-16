import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { regionName } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { formatAzPhone } from "@/lib/phone";
import { minutesToHhmm, bakuToday, weekdayOf } from "@/lib/time";
import { currentPhone } from "@/lib/session";
import { BookingWidget } from "./BookingWidget";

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

  const [services, barbers, hours, phone] = await Promise.all([
    db.select().from(schema.services).where(and(eq(schema.services.shopId, shop.id), eq(schema.services.active, true))).orderBy(asc(schema.services.price)),
    db.select({ id: schema.barbers.id, name: schema.barbers.name }).from(schema.barbers).where(and(eq(schema.barbers.shopId, shop.id), eq(schema.barbers.active, true))).orderBy(asc(schema.barbers.id)),
    db.select().from(schema.workingHours).where(eq(schema.workingHours.shopId, shop.id)).orderBy(asc(schema.workingHours.weekday)),
    currentPhone(),
  ]);

  const todayHours = hours.find((x) => x.weekday === weekdayOf(bakuToday()));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
      <div className="space-y-6">
        <div className="card p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] bg-accent-soft text-2xl font-black text-accent">
              {shop.name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{shop.name}</h1>
              <p className="mt-1 font-semibold text-muted">
                {regionName(shop.city, locale)}
                {shop.address ? `, ${shop.address}` : ""}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className={`pill ${!todayHours || todayHours.closed ? "bg-paper text-muted" : "bg-[#dff5ec] text-ok"}`}>
              {t.dash.today}:{" "}
              {!todayHours || todayHours.closed ? t.shop.closed : `${minutesToHhmm(todayHours.openMin)}–${minutesToHhmm(todayHours.closeMin)}`}
            </span>
            {shop.phone && (
              <a href={`tel:${shop.phone}`} className="pill press bg-accent-soft text-accent hover:bg-accent hover:text-white">
                {formatAzPhone(shop.phone)}
              </a>
            )}
          </div>
          {shop.description && <p className="mt-5 max-w-prose whitespace-pre-line font-semibold text-ink/80">{shop.description}</p>}
        </div>

        <section>
          <h2 className="section-title mb-3 px-2">{t.shop.services}</h2>
          {services.length === 0 ? (
            <p className="card p-6 font-semibold text-muted">{t.shop.noServices}</p>
          ) : (
            <ul className="card divide-y divide-line overflow-hidden">
              {services.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-6 py-4">
                  <div>
                    <div className="font-extrabold">{s.name}</div>
                    <div className="text-sm font-semibold text-muted">{s.durationMin} {t.common.minutes}</div>
                  </div>
                  <div className="text-lg font-black">{formatAzn(s.price)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {barbers.length > 0 && (
          <section>
            <h2 className="section-title mb-3 px-2">{t.shop.barbers}</h2>
            <ul className="flex flex-wrap gap-3">
              {barbers.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-full bg-white py-2 pl-2 pr-5 font-extrabold shadow-[0_8px_20px_-14px_rgb(60_40_140/0.4)]">
                  <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-sm font-black text-accent">
                    {b.name.trim().charAt(0).toUpperCase()}
                  </span>
                  {b.name}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="section-title mb-3 px-2">{t.shop.hours}</h2>
          <ul className="card max-w-md divide-y divide-line overflow-hidden text-[15px]">
            {t.weekdays.map((day, i) => {
              const h = hours.find((x) => x.weekday === i);
              const isToday = weekdayOf(bakuToday()) === i;
              return (
                <li key={i} className={`flex justify-between px-6 py-3 ${isToday ? "bg-accent-soft/60 font-extrabold" : "font-semibold"}`}>
                  <span>{day}</span>
                  <span className={!h || h.closed ? "text-muted" : ""}>
                    {!h || h.closed ? t.shop.closed : `${minutesToHhmm(h.openMin)} – ${minutesToHhmm(h.closeMin)}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        {services.length > 0 && barbers.length > 0 && (
          <BookingWidget
            t={t}
            locale={locale}
            shop={{ id: shop.id, name: shop.name }}
            services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price }))}
            barbers={barbers}
            closedWeekdays={t.weekdays.map((_, i) => i).filter((i) => { const h = hours.find((x) => x.weekday === i); return !h || h.closed; })}
            today={bakuToday()}
            loggedIn={!!phone}
          />
        )}
      </aside>
    </div>
  );
}
