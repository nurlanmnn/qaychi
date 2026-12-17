import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";
import { formatAzPhone, normalizeAzPhone } from "@/lib/phone";
import { PhoneField } from "@/components/PhoneField";
import { addBarberAction, addSelfAsBarberAction, resendInviteAction, toggleBarberAction, toggleBarberHomeAction } from "../actions";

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
        <p className="unveil note bg-ok-soft text-ok">{fmt(t.dash.inviteSent, { phone: formatAzPhone(invited) })}</p>
      )}
      <div className="grid gap-12 md:grid-cols-[minmax(0,1fr)_360px] md:gap-16">
        <div className="space-y-10 self-start">
          <ul className="border-t border-line">
            {barbers.length === 0 && <li className="border-b border-line py-6 text-muted">{t.dash.setupBarbers}</li>}
            {barbers.map((b) => (
              <li key={b.id} className={`flex flex-wrap items-center justify-between gap-3 border-b border-line py-4`}>
                <div>
                  <div className={`font-semibold ${b.active ? "" : "text-muted"}`}>{b.name}</div>
                  {b.phone && <div className="mt-0.5 text-[15px] text-muted">{formatAzPhone(b.phone)}</div>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.phone && b.phone !== shop.ownerPhone && b.active && (
                    <form action={resendInviteAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className="btn-ghost btn-sm">{t.dash.resendInvite}</button>
                    </form>
                  )}
                  {shop.homeVisits && b.active && (
                    <form action={toggleBarberHomeAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className={`btn-ghost btn-sm ${b.homeVisits ? "text-accent" : "text-muted"}`} aria-pressed={b.homeVisits}>
                        {b.homeVisits ? t.dash.homeBarberOn : t.dash.homeBarberOff}
                      </button>
                    </form>
                  )}
                  <form action={toggleBarberAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <button className={`btn-ghost btn-sm ${b.active ? "text-ok" : "text-muted"}`}>{b.active ? t.common.active : t.common.inactive}</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
          {!ownerIsBarber && (
            <form action={addSelfAsBarberAction} className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <p className="mb-5 max-w-prose leading-relaxed text-muted">{t.dash.addMeHint}</p>
                <label className="label" htmlFor="selfName">{t.dash.yourName}</label>
                <input id="selfName" name="name" className="input" required maxLength={60} autoComplete="name" />
              </div>
              <button className="btn-ghost shrink-0">{t.dash.addMe}</button>
            </form>
          )}
        </div>
        <form action={addBarberAction} className="panel space-y-5 self-start p-6">
          <div>
            <label className="label" htmlFor="name">{t.dash.barberName}</label>
            <input id="name" name="name" className="input" required maxLength={60} />
          </div>
          <div>
            <label className="label" htmlFor="phone">
              {t.dash.barberPhone} <span className="font-normal text-muted">({t.common.optional})</span>
            </label>
            <PhoneField id="phone" name="phone" />
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.dash.barberPhoneHint}</p>
          </div>
          <button className="btn w-full">{t.common.add}</button>
        </form>
      </div>
    </div>
  );
}
