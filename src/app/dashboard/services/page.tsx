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
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <ul className="card divide-y divide-line self-start overflow-hidden">
        {services.length === 0 && <li className="p-6 text-sm font-semibold text-muted">{t.dash.setupServices}</li>}
        {services.map((s) => (
          <li key={s.id} className={`flex items-center justify-between gap-3 px-6 py-4 ${s.active ? "" : "opacity-50"}`}>
            <div>
              <div className="font-extrabold">{s.name}</div>
              <div className="text-sm font-semibold text-muted">{s.durationMin} {t.common.minutes} · {formatAzn(s.price)}</div>
            </div>
            <form action={toggleServiceAction}>
              <input type="hidden" name="id" value={s.id} />
              <button className={`btn-ghost btn-sm ${s.active ? "text-ok" : ""}`}>{s.active ? t.common.active : t.common.inactive}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addServiceAction} className="card space-y-4 self-start p-6">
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
        {error && <p className="rounded-2xl bg-bad/10 px-4 py-2.5 text-sm font-bold text-bad">{t.dash.serviceError}</p>}
        <button className="btn w-full">{t.common.add}</button>
      </form>
    </div>
  );
}
