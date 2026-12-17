import Link from "next/link";
import { and, eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { cityOptions, regionName, isRegion } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { fmt } from "@/lib/i18n/format";
import { fold, FOLD_FROM, FOLD_TO } from "@/lib/fold";
import { ShopSearch } from "@/components/ShopSearch";
import { ShopResults } from "@/components/ShopResults";
import { todayFreeStarts } from "@/lib/booking";
import { coverThumbs } from "@/lib/photo-query";
import { minutesToHhmm } from "@/lib/time";

export default async function Home({ searchParams }: PageProps<"/">) {
  const { locale, t } = await getI18n();
  const sp = await searchParams;
  const city = typeof sp.city === "string" && isRegion(sp.city) ? sp.city : "";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";

  const minPrice = db
    .select({ shopId: schema.services.shopId, min: sql<number>`min(${schema.services.price})`.as("min") })
    .from(schema.services)
    .where(eq(schema.services.active, true))
    .groupBy(schema.services.shopId)
    .as("mp");

  const shops = await db
    .select({ shop: schema.shops, minPrice: minPrice.min })
    .from(schema.shops)
    .leftJoin(minPrice, eq(minPrice.shopId, schema.shops.id))
    .where(and(city ? eq(schema.shops.city, city) : undefined, q ? ilike(sql`translate(${schema.shops.name}, ${FOLD_FROM}, ${FOLD_TO})`, `%${fold(q).replace(/[%_\\]/g, "")}%`) : undefined))
    .orderBy(sql`${minPrice.min} is null`, schema.shops.createdAt)
    .limit(200);

  const ids = shops.map(({ shop }) => shop.id);
  // One after the other: running both at once needs more pooled connections than a function has.
  const free = await todayFreeStarts(ids);
  const covers = await coverThumbs(ids);
  const earliest = shops
    .flatMap(({ shop }) => {
      const first = free.get(shop.id)?.[0];
      return first == null ? [] : [{ shop, first }];
    })
    .sort((a, b) => a.first - b.first)
    .slice(0, 3);

  return (
    <div className="space-y-16 sm:space-y-24">
      <div>
        <section className="overflow-hidden rounded-[28px] bg-accent text-paper lg:grid lg:grid-cols-[1.15fr_1fr]">
          <div className="px-6 pb-20 pt-10 sm:px-12 sm:pb-24 sm:pt-14">
            <h1 className="font-display text-[2.5rem] leading-[1.04] text-balance sm:text-[3.5rem]">{t.home.title}</h1>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-on-accent text-pretty">{t.home.subtitle}</p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-brass">
              {[t.home.perkSms, t.home.perkNoCalls].map((p) => (
                <li key={p} className="flex items-center gap-2">
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-accent-2 px-12 pb-24 pt-14 max-lg:hidden">
            <h2 className="text-sm font-semibold text-brass">{t.home.earliest}</h2>
            {earliest.length === 0 ? (
              <p className="mt-4 max-w-xs leading-relaxed text-on-accent">{t.home.earliestNone}</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {earliest.map(({ shop, first }) => (
                  <li key={shop.id}>
                    <Link href={`/s/${shop.slug}`} className="press flex items-center justify-between gap-4 rounded-2xl bg-accent px-5 py-4 hover:bg-accent-dark">
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{shop.name}</span>
                        <span className="block truncate text-sm text-on-accent">{regionName(shop.city, locale)}{shop.address ? `, ${shop.address}` : ""}</span>
                      </span>
                      <span className="shrink-0 rounded-xl bg-brass px-3 py-1.5 text-[15px] font-extrabold tabular-nums text-accent">{minutesToHhmm(first)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <ShopSearch t={t} city={city} q={q} options={[{ value: "", label: t.home.allCities, search: t.home.allCities }, ...cityOptions(locale)]}>
          <p role="status" className="sr-only">{`${t.home.results}: ${shops.length}`}</p>
          <ShopResults
            t={t}
            locale={locale}
            emptyText={q ? t.home.noMatch : t.home.empty}
            shops={shops.map(({ shop, minPrice }) => ({
              id: shop.id,
              slug: shop.slug,
              name: shop.name,
              place: `${regionName(shop.city, locale)}${shop.address ? `, ${shop.address}` : ""}`,
              lat: shop.lat,
              lng: shop.lng,
              homeVisits: shop.homeVisits,
              price: minPrice != null ? fmt(t.home.from, { price: formatAzn(minPrice) }) : null,
              photo: covers.get(shop.id) ?? null,
              free: (free.get(shop.id) ?? []).map(minutesToHhmm),
            }))}
          />
        </ShopSearch>
      </div>

      <section className="flex flex-col items-start justify-between gap-6 rounded-[28px] bg-card p-8 sm:p-10 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-[1.625rem] leading-tight text-balance sm:text-3xl">{t.home.ownerCta}</h2>
          <p className="mt-2 max-w-lg leading-relaxed text-muted">{t.home.ownerCtaText}</p>
        </div>
        <Link href="/business" className="btn shrink-0">{t.home.startFree}</Link>
      </section>
    </div>
  );
}
