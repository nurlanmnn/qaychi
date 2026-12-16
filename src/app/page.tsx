import Link from "next/link";
import { and, eq, ilike, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getI18n } from "@/lib/i18n/server";
import { cityOptions, regionName, isRegion } from "@/lib/regions";
import { formatAzn } from "@/lib/money";
import { fmt } from "@/lib/i18n/format";
import { CitySelect } from "@/components/CitySelect";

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

  return (
    <div className="space-y-16 sm:space-y-24">
      <div>
        <section className="text-center sm:pt-8">
          <h1 className="mx-auto max-w-3xl font-display text-[2.5rem] leading-[1.12] tracking-[-0.02em] text-balance sm:text-[4.125rem]">{t.home.title}</h1>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-muted text-pretty">{t.home.subtitle}</p>
          <form
            className="mx-auto mt-9 flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:gap-0 sm:rounded-full sm:border sm:border-edge sm:p-1.5 sm:transition-colors sm:duration-300 sm:focus-within:border-accent"
            action="/"
          >
            <div className="sm:w-60 sm:shrink-0">
              <CitySelect
                id="city"
                name="city"
                defaultValue={city}
                label={t.common.city}
                searchLabel={t.common.citySearch}
                emptyText={t.common.cityNone}
                options={[{ value: "", label: t.home.allCities, search: t.home.allCities }, ...cityOptions(locale)]}
                className="min-h-12 rounded-full border border-edge px-5 sm:border-transparent"
              />
            </div>
            <span aria-hidden className="h-5 w-px shrink-0 bg-edge max-sm:hidden" />
            <input
              name="q"
              defaultValue={q}
              placeholder={t.home.searchPlaceholder}
              aria-label={t.home.searchPlaceholder}
              className="min-h-12 min-w-0 rounded-full border border-edge px-5 text-base outline-none placeholder:text-muted max-sm:focus:border-accent sm:flex-1 sm:border-0"
            />
            <button className="btn shrink-0">{t.home.search}</button>
          </form>
        </section>

        <section className="mt-14 sm:mt-20">
          <h2 className="sr-only">{t.home.results}</h2>
          {shops.length === 0 ? (
            <p className="border-t border-line pt-10 text-center text-muted">{t.home.empty}</p>
          ) : (
            <ul className="directory grid sm:grid-cols-2 lg:grid-cols-3">
              {shops.map(({ shop, minPrice }) => (
                <li key={shop.id}>
                  <Link href={`/s/${shop.slug}`} className="group block h-full py-7">
                    <span className="block font-display text-[1.625rem] font-medium leading-snug transition-colors duration-300 group-hover:text-accent">{shop.name}</span>
                    <span className="mt-1.5 block text-[15px] text-muted">
                      {regionName(shop.city, locale)}
                      {shop.address ? `, ${shop.address}` : ""}
                    </span>
                    {minPrice != null && <span className="mt-4 block text-[15px] font-medium text-accent">{fmt(t.home.from, { price: formatAzn(minPrice) })}</span>}
                    {shop.homeVisits && <span className="mt-1 block text-[15px] text-muted">{t.shop.homeVisits}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-accent p-8 text-white sm:p-12 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-display text-[1.75rem] leading-tight tracking-[-0.01em] text-balance sm:text-4xl">{t.home.ownerCta}</h2>
          <p className="mt-3 max-w-lg leading-relaxed text-[#ecd5de]">{t.home.ownerCtaText}</p>
        </div>
        <Link href="/business" className="btn shrink-0 bg-white text-accent hover:bg-accent-soft">{t.home.startFree}</Link>
      </section>
    </div>
  );
}
