import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { formatAzPhone } from "@/lib/phone";
import { addBarberAction, toggleBarberAction } from "../actions";

export default async function BarbersPage() {
  const shop = await requireOwnerPage();
  const { t } = await getI18n();
  const barbers = await db.select().from(schema.barbers).where(eq(schema.barbers.shopId, shop.id)).orderBy(asc(schema.barbers.id));

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_320px]">
      <ul className="card divide-y divide-line self-start overflow-hidden">
        {barbers.length === 0 && <li className="p-6 text-sm font-semibold text-muted">{t.dash.setupBarbers}</li>}
        {barbers.map((b) => (
          <li key={b.id} className={`flex items-center justify-between gap-3 px-6 py-4 ${b.active ? "" : "opacity-50"}`}>
            <div>
              <div className="font-extrabold">{b.name}</div>
              {b.phone && <div className="text-sm font-semibold text-muted">{formatAzPhone(b.phone)}</div>}
            </div>
            <form action={toggleBarberAction}>
              <input type="hidden" name="id" value={b.id} />
              <button className={`btn-ghost btn-sm ${b.active ? "text-ok" : ""}`}>{b.active ? t.common.active : t.common.inactive}</button>
            </form>
          </li>
        ))}
      </ul>
      <form action={addBarberAction} className="card space-y-4 self-start p-6">
        <div>
          <label className="label" htmlFor="name">{t.dash.barberName}</label>
          <input id="name" name="name" className="input" required maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="phone">
            {t.dash.barberPhone} <span className="font-normal text-muted">({t.common.optional})</span>
          </label>
          <input id="phone" name="phone" className="input" inputMode="tel" placeholder="+994 50 123 45 67" />
        </div>
        <button className="btn w-full">{t.common.add}</button>
      </form>
    </div>
  );
}
