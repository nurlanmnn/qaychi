import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { formatAzPhone } from "@/lib/phone";
import { updateShopAction, unflagAction } from "../actions";
import { ShopForm } from "../ShopForm";

export default async function SettingsPage({ searchParams }: PageProps<"/dashboard/settings">) {
  const shop = await requireOwnerPage();
  const { locale, t } = await getI18n();
  const saved = !!(await searchParams).saved;
  const flags = await db
    .select()
    .from(schema.customerFlags)
    .where(and(eq(schema.customerFlags.shopId, shop.id), eq(schema.customerFlags.flagged, true)))
    .orderBy(desc(schema.customerFlags.updatedAt));

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
      <div>
        <h2 className="section-title mb-6">{t.dash.profile}</h2>
        <ShopForm
          t={t}
          locale={locale}
          action={updateShopAction}
          withDeposit
          saved={saved}
          submitLabel={t.common.save}
          initial={{
            name: shop.name,
            city: shop.city,
            address: shop.address,
            lat: shop.lat,
            lng: shop.lng,
            phone: shop.phone,
            description: shop.description,
            depositMode: shop.depositMode,
            depositValue: shop.depositMode === "fixed" ? String(shop.depositValue / 100) : shop.depositMode === "percent" ? String(shop.depositValue) : "",
            homeVisits: shop.homeVisits,
            homeVisitFee: shop.homeVisitFee ? String(shop.homeVisitFee / 100) : "",
            homeVisitTravelMin: shop.homeVisitTravelMin,
            homeVisitArea: shop.homeVisitArea,
          }}
        />
      </div>
      <div className="self-start">
        <h2 className="section-title mb-4">{t.dash.flaggedCustomers}</h2>
        {flags.length === 0 ? (
          <p className="border-t border-line pt-4 text-muted">{t.dash.noFlagged}</p>
        ) : (
          <ul className="border-t border-line">
            {flags.map((f) => (
              <li key={f.phone} className="flex items-center justify-between gap-3 border-b border-line py-3">
                <span>
                  {formatAzPhone(f.phone)}
                  <span className="block text-sm text-muted">{f.noShows} {t.dash.noShows}</span>
                </span>
                <form action={unflagAction}>
                  <input type="hidden" name="phone" value={f.phone} />
                  <button className="btn-ghost btn-sm">{t.dash.unflag}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
