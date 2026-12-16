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
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card p-6 sm:p-8">
        <h2 className="section-title mb-5">{t.dash.profile}</h2>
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
            phone: shop.phone,
            description: shop.description,
            depositMode: shop.depositMode,
            depositValue: shop.depositMode === "fixed" ? String(shop.depositValue / 100) : shop.depositMode === "percent" ? String(shop.depositValue) : "",
          }}
        />
      </div>
      <div className="card self-start p-6">
        <h2 className="mb-3 text-lg font-black">{t.dash.flaggedCustomers}</h2>
        {flags.length === 0 ? (
          <p className="text-sm font-semibold text-muted">{t.dash.noFlagged}</p>
        ) : (
          <ul className="space-y-2">
            {flags.map((f) => (
              <li key={f.phone} className="flex items-center justify-between gap-2 rounded-2xl bg-paper py-2 pl-4 pr-2 text-sm font-bold">
                <span>
                  {formatAzPhone(f.phone)} <span className="text-muted">· {f.noShows} {t.dash.noShows}</span>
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
