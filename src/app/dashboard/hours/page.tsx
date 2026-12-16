import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { minutesToHhmm } from "@/lib/time";
import { saveHoursAction } from "../actions";

export default async function HoursPage({ searchParams }: PageProps<"/dashboard/hours">) {
  const shop = await requireOwnerPage();
  const { t } = await getI18n();
  const saved = (await searchParams).saved;
  const hours = await db.select().from(schema.workingHours).where(eq(schema.workingHours.shopId, shop.id));

  return (
    <form action={saveHoursAction} className="card max-w-lg space-y-1 p-5 sm:p-6">
      <div className="grid grid-cols-[1fr_90px_90px_auto] gap-2 px-2 pb-1 text-xs font-bold text-muted">
        <span />
        <span>{t.dash.open}</span>
        <span>{t.dash.close}</span>
        <span>{t.dash.closedDay}</span>
      </div>
      {t.weekdays.map((day, i) => {
        const h = hours.find((x) => x.weekday === i);
        return (
          <div key={i} className="grid grid-cols-[1fr_90px_90px_auto] items-center gap-2 rounded-2xl px-2 py-1 transition-colors hover:bg-paper">
            <span className="text-sm font-bold">{day}</span>
            <input type="time" step={900} name={`open-${i}`} defaultValue={minutesToHhmm(h?.openMin ?? 600)} className="input rounded-xl px-2 py-2 text-sm" />
            <input type="time" step={900} name={`close-${i}`} defaultValue={minutesToHhmm(h?.closeMin ?? 1200)} className="input rounded-xl px-2 py-2 text-sm" />
            <input type="checkbox" name={`closed-${i}`} defaultChecked={h ? h.closed : i === 6} className="mx-auto h-5 w-5 accent-accent" aria-label={t.dash.closedDay} />
          </div>
        );
      })}
      <div className="flex items-center gap-3 pt-3">
        <button className="btn">{t.common.save}</button>
        {saved && <span className="rise text-sm font-bold text-ok">{t.common.saved}</span>}
      </div>
    </form>
  );
}
