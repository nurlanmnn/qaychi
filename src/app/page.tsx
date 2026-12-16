import Link from "next/link";
import { and, eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { REGIONS, regionName, isRegion } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { fmt } from "@/lib/i18n/format";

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
    .where(and(city ? eq(schema.shops.city, city) : undefined, q ? ilike(schema.shops.name, `%${q.replace(/[%_]/g, "")}%`) : undefined))
    .orderBy(sql`${minPrice.min} is null`, schema.shops.createdAt)
    .limit(60);

  const sortedRegions = [...REGIONS].sort((a, b) => a[locale].localeCompare(b[locale], locale));

  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-ink px-6 py-10 text-white sm:px-10 sm:py-14">
        <h1 className="max-w-xl text-3xl font-bold leading-tight sm:text-4xl">{t.home.title}</h1>
        <p className="mt-3 max-w-xl text-white/70">{t.home.subtitle}</p>
        <form className="mt-6 flex flex-col gap-2 sm:flex-row" action="/">
          <select name="city" defaultValue={city} className="input text-ink sm:max-w-56" aria-label={t.common.city}>
            <option value="">{t.home.allCities}</option>
            {sortedRegions.map((r) => (
              <option key={r.slug} value={r.slug}>{r[locale]}</option>
            ))}
          </select>
          <input name="q" defaultValue={q} placeholder={t.home.searchPlaceholder} className="input text-ink" />
          <button className="btn shrink-0">{t.home.search}</button>
        </form>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">{t.home.results}</h2>
        {shops.length === 0 ? (
          <p className="text-muted">{t.home.empty}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map(({ shop, minPrice }) => (
              <li key={shop.id}>
                <Link href={`/s/${shop.slug}`} className="card block h-full p-5 transition hover:border-ink">
                  <div className="font-semibold">{shop.name}</div>
                  <div className="mt-1 text-sm text-muted">
                    {regionName(shop.city, locale)}
                    {shop.address ? ` · ${shop.address}` : ""}
                  </div>
                  {minPrice != null && (
                    <div className="mt-3 text-sm">
                      {fmt(t.home.from, { price: formatAzn(minPrice) })}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">{t.home.ownerCta}</h2>
          <p className="mt-1 text-sm text-muted">{t.home.ownerCtaText}</p>
        </div>
        <Link href="/dashboard" className="btn shrink-0">{t.home.startFree}</Link>
      </section>
    </div>
  );
}
