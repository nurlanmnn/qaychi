import Link from "next/link";
import { and, eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { regionsSorted, regionName, isRegion } from "@/lib/regions";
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

  const sortedRegions = regionsSorted(locale);

  return (
    <div className="space-y-14">
      <section className="pt-8 text-center sm:pt-14">
        <h1 className="mx-auto max-w-2xl text-[2.5rem] font-black leading-[1.05] tracking-tight text-balance sm:text-6xl">{t.home.title}</h1>
        <p className="mx-auto mt-4 max-w-md text-lg font-semibold text-muted text-pretty">{t.home.subtitle}</p>
        <form
          className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-[32px] bg-white p-2 shadow-[0_20px_50px_-24px_rgb(60_40_140/0.35)] sm:flex-row sm:rounded-full"
          action="/"
        >
          <select
            name="city"
            defaultValue={city}
            className="press rounded-full bg-paper px-5 py-3 text-[15px] font-bold outline-none sm:max-w-52"
            aria-label={t.common.city}
          >
            <option value="">{t.home.allCities}</option>
            {sortedRegions.map((r) => (
              <option key={r.slug} value={r.slug}>{r[locale]}</option>
            ))}
          </select>
          <input
            name="q"
            defaultValue={q}
            placeholder={t.home.searchPlaceholder}
            aria-label={t.home.searchPlaceholder}
            className="min-w-0 flex-1 rounded-full px-5 py-3 text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-muted/70"
          />
          <button className="btn shrink-0">{t.home.search}</button>
        </form>
      </section>

      <section>
        <h2 className="section-title mb-5">{t.home.results}</h2>
        {shops.length === 0 ? (
          <p className="card p-8 text-center font-semibold text-muted">{t.home.empty}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shops.map(({ shop, minPrice }) => (
              <li key={shop.id}>
                <Link
                  href={`/s/${shop.slug}`}
                  className="card press flex h-full items-center gap-4 p-4 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-20px_rgb(60_40_140/0.35)]"
                >
                  <span
                    aria-hidden
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] text-2xl font-black"
                    style={tint(shop.id)}
                  >
                    {shop.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[17px] font-extrabold">{shop.name}</span>
                    <span className="mt-0.5 block truncate text-sm font-semibold text-muted">
                      {regionName(shop.city, locale)}
                      {shop.address ? `, ${shop.address}` : ""}
                    </span>
                    {minPrice != null && (
                      <span className="pill mt-2 bg-accent-soft text-accent">{fmt(t.home.from, { price: formatAzn(minPrice) })}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col items-start justify-between gap-5 rounded-[32px] bg-ink p-7 text-white sm:flex-row sm:items-center sm:p-9">
        <div>
          <h2 className="text-2xl font-black tracking-tight">{t.home.ownerCta}</h2>
          <p className="mt-1 max-w-md font-semibold text-white/70">{t.home.ownerCtaText}</p>
        </div>
        <Link href="/dashboard" className="press inline-flex min-h-12 shrink-0 items-center rounded-full bg-white px-6 font-extrabold text-ink hover:bg-accent-soft">
          {t.home.startFree}
        </Link>
      </section>
    </div>
  );
}

/** Soft pastel tile per shop, picked from the id so it stays the same. */
const TINTS = [
  ["#ece7ff", "#4b2fc0"],
  ["#ffe6ef", "#a3164a"],
  ["#dff5ec", "#14684a"],
  ["#fff0d9", "#8a4d00"],
  ["#e1f0ff", "#1f5aa6"],
];
function tint(id: number) {
  const [bg, fg] = TINTS[id % TINTS.length];
  return { background: bg, color: fg };
}
