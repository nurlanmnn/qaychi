import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { formatAzn } from "@/lib/money";
import { addServiceAction, toggleServiceAction } from "../actions";

export default async function ServicesPage({ searchParams }: PageProps<"/dashboard/services">) {
  const shop = await requireOwnerPage();
  const { t } = await getI18n();
  const error = (await searchParams).error;
  const services = await db.select().from(schema.services).where(eq(schema.services.shopId, shop.id)).orderBy(asc(schema.services.id));

  return (
    <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_360px] md:gap-16">
      <ul className="self-start border-t border-line">
        {services.length === 0 && <li className="border-b border-line py-6 text-muted">{t.dash.setupServices}</li>}
        {services.map((s) => (
          <li key={s.id} className={`flex items-center justify-between gap-3 border-b border-line py-4`}>
            <div>
              <div className={`font-semibold ${s.active ? "" : "text-muted"}`}>{s.name}</div>
              <div className="mt-0.5 text-[15px] text-muted">{s.durationMin} {t.common.minutes}, {formatAzn(s.price)}</div>
            </div>
            <form action={toggleServiceAction}>
              <input type="hidden" name="id" value={s.id} />
              <button className={`btn-ghost btn-sm ${s.active ? "text-ok" : "text-muted"}`}>{s.active ? t.common.active : t.common.inactive}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addServiceAction} className="panel space-y-5 self-start p-6">
        <div>
          <label className="label" htmlFor="name">{t.dash.serviceName}</label>
          <input id="name" name="name" className="input" required maxLength={80} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="duration">{t.dash.duration}</label>
            <input id="duration" name="duration" type="number" min={5} max={480} step={5} defaultValue={30} className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="price">{t.dash.price}</label>
            <input id="price" name="price" inputMode="decimal" className="input" required />
          </div>
        </div>
        {error && <p className="note bg-bad-soft text-bad">{t.dash.serviceError}</p>}
        <button className="btn w-full">{t.common.add}</button>
      </form>
    </div>
  );
}
