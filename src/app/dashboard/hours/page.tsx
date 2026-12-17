import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireOwnerPage } from "@/lib/owner";
import { getI18n } from "@/lib/i18n/server";
import { minutesToHhmm } from "@/lib/time";
import { saveHoursAction } from "../actions";

/** Phone: day and "closed" on one line, the two times below. Wider screens: one row. */
const ROW = "grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-[1fr_9rem_9rem_6rem] sm:gap-4";

export default async function HoursPage({ searchParams }: PageProps<"/dashboard/hours">) {
  const shop = await requireOwnerPage();
  const { t } = await getI18n();
  const saved = (await searchParams).saved;
  const hours = await db.select().from(schema.workingHours).where(eq(schema.workingHours.shopId, shop.id));

  return (
    <form action={saveHoursAction} className="max-w-2xl">
      <div aria-hidden className={`${ROW} border-b border-line pb-3 text-sm text-muted max-sm:hidden`}>
        <span />
        <span>{t.dash.open}</span>
        <span>{t.dash.close}</span>
        <span className="text-center">{t.dash.closedDay}</span>
      </div>
      {t.weekdays.map((day, i) => {
        const h = hours.find((x) => x.weekday === i);
        return (
          <div key={i} role="group" aria-label={day} className={`${ROW} items-center border-b border-line py-4 sm:py-2.5`}>
            <span className="max-sm:font-semibold">{day}</span>
            <input type="time" step={900} name={`open-${i}`} defaultValue={minutesToHhmm(h?.openMin ?? 600)} aria-label={t.dash.open} className="input py-2 tabular-nums max-sm:row-start-2" />
            <input type="time" step={900} name={`close-${i}`} defaultValue={minutesToHhmm(h?.closeMin ?? 1200)} aria-label={t.dash.close} className="input py-2 tabular-nums max-sm:row-start-2" />
            <label className="flex min-h-10 cursor-pointer items-center justify-end gap-3 text-sm text-muted sm:justify-center">
              <span className="sm:sr-only">{t.dash.closedDay}</span>
              <input type="checkbox" name={`closed-${i}`} defaultChecked={h ? h.closed : i === 6} className="h-5 w-5" />
            </label>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-8">
        <button className="btn">{t.common.save}</button>
        {saved && <span className="unveil text-[15px] text-ok">{t.common.saved}</span>}
      </div>
    </form>
  );
}
