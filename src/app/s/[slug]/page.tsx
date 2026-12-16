import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { regionName } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { formatAzPhone } from "@/lib/phone";
import { minutesToHhmm, bakuToday } from "@/lib/time";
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

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold">{shop.name}</h1>
          <p className="mt-1 text-muted">
            {regionName(shop.city, locale)}
            {shop.address ? ` · ${shop.address}` : ""}
          </p>
          {shop.phone && (
            <a href={`tel:${shop.phone}`} className="mt-1 inline-block text-sm text-accent">{formatAzPhone(shop.phone)}</a>
          )}
          {shop.description && <p className="mt-4 max-w-prose whitespace-pre-line">{shop.description}</p>}
        </div>

        <section>
          <h2 className="mb-3 text-lg font-semibold">{t.shop.services}</h2>
          {services.length === 0 ? (
            <p className="text-muted">{t.shop.noServices}</p>
          ) : (
            <ul className="card divide-y divide-line">
              {services.map((s) => (
                <li key={s.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-sm text-muted">{s.durationMin} {t.common.minutes}</div>
                  </div>
                  <div className="font-semibold">{formatAzn(s.price)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {barbers.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-semibold">{t.shop.barbers}</h2>
            <div className="flex flex-wrap gap-2">
              {barbers.map((b) => (
                <span key={b.id} className="chip">{b.name}</span>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="mb-3 text-lg font-semibold">{t.shop.hours}</h2>
          <ul className="card max-w-sm divide-y divide-line text-sm">
            {t.weekdays.map((day, i) => {
              const h = hours.find((x) => x.weekday === i);
              return (
                <li key={i} className="flex justify-between px-4 py-2">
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

      <aside className="lg:sticky lg:top-6 lg:self-start">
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
