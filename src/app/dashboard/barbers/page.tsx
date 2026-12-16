import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";
import { formatAzPhone, normalizeAzPhone } from "@/lib/phone";
import { PhoneField } from "@/components/PhoneField";
import { addBarberAction, addSelfAsBarberAction, resendInviteAction, toggleBarberAction } from "../actions";

export default async function BarbersPage({ searchParams }: PageProps<"/dashboard/barbers">) {
  const shop = await requireOwnerPage();
  const { t } = await getI18n();
  const invitedRaw = (await searchParams).invited;
  const invited = typeof invitedRaw === "string" ? normalizeAzPhone(invitedRaw) : null;
  const barbers = await db.select().from(schema.barbers).where(eq(schema.barbers.shopId, shop.id)).orderBy(asc(schema.barbers.id));
  const ownerIsBarber = barbers.some((b) => b.phone === shop.ownerPhone);

  return (
    <div className="space-y-6">
      {invited && (
        <p className="rise rounded-2xl bg-[#dff5ec] px-4 py-3 text-sm font-bold text-ok">{fmt(t.dash.inviteSent, { phone: formatAzPhone(invited) })}</p>
      )}
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="space-y-4 self-start">
          <ul className="card divide-y divide-line overflow-hidden">
            {barbers.length === 0 && <li className="p-6 text-sm font-semibold text-muted">{t.dash.setupBarbers}</li>}
            {barbers.map((b) => (
              <li key={b.id} className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 ${b.active ? "" : "opacity-50"}`}>
                <div className="flex items-center gap-3">
                  <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-sm font-black text-accent">
                    {b.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <div className="font-extrabold">{b.name}</div>
                    {b.phone && <div className="text-sm font-semibold text-muted">{formatAzPhone(b.phone)}</div>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.phone && b.phone !== shop.ownerPhone && b.active && (
                    <form action={resendInviteAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className="btn-ghost btn-sm">{t.dash.resendInvite}</button>
                    </form>
                  )}
                  <form action={toggleBarberAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <button className={`btn-ghost btn-sm ${b.active ? "text-ok" : ""}`}>{b.active ? t.common.active : t.common.inactive}</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
          {!ownerIsBarber && (
            <form action={addSelfAsBarberAction} className="card flex flex-col gap-3 p-6 sm:flex-row sm:items-end">
              <div className="flex-1">
                <p className="mb-3 text-sm font-semibold text-muted">{t.dash.addMeHint}</p>
                <label className="label" htmlFor="selfName">{t.dash.yourName}</label>
                <input id="selfName" name="name" className="input" required maxLength={60} autoComplete="name" />
              </div>
              <button className="btn-ghost shrink-0">{t.dash.addMe}</button>
            </form>
          )}
        </div>
        <form action={addBarberAction} className="card space-y-4 self-start p-6">
          <div>
            <label className="label" htmlFor="name">{t.dash.barberName}</label>
            <input id="name" name="name" className="input" required maxLength={60} />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              {t.dash.barberPhone} <span className="font-semibold text-muted">({t.common.optional})</span>
            </label>
            <PhoneField id="phone" name="phone" />
            <p className="mt-1.5 text-xs font-semibold text-muted">{t.dash.barberPhoneHint}</p>
          </div>
          <button className="btn w-full">{t.common.add}</button>
        </form>
      </div>
    </div>
  );
}
