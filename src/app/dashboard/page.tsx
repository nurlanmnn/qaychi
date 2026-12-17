import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, eq, gte, lt, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { getStaffContext } from "@/lib/access";
import { getI18n } from "@/lib/i18n/server";
import { fmt, formatDay } from "@/lib/i18n/format";
import { addDays, bakuHhmm, bakuToUtc, bakuToday, isValidDate, weekdayOf } from "@/lib/time";
import { formatAzPhone } from "@/lib/phone";
import { formatAzn } from "@/lib/money";
import { regionName } from "@/lib/regions";
import { expireUnpaid } from "@/lib/booking";
import { createShopAction, setAppointmentStatusAction } from "./actions";
import { ShopForm } from "./ShopForm";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const ctx = await getStaffContext();
  // The layout redirects too, but pages render alongside it, so check here as well.
  if (!ctx.phone) redirect("/login?next=/dashboard");
  const { locale, t } = await getI18n();

  if (!ctx.shop) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="title">{t.dash.createShop}</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-muted">{t.dash.createShopText}</p>
        <p className="note mb-10 mt-6 bg-wash text-muted">{fmt(t.dash.barberNotLinked, { phone: formatAzPhone(ctx.phone) })}</p>
        <ShopForm t={t} locale={locale} action={createShopAction} withTeam submitLabel={t.dash.createShop} />
      </div>
    );
  }

  const shop = ctx.shop;
  const sp = await searchParams;
  const date = typeof sp.date === "string" && isValidDate(sp.date) ? sp.date : bakuToday();
  await expireUnpaid();

  const [appts, barberCount, serviceCount, flags] = await Promise.all([
    db
      .select({ a: schema.appointments, serviceName: schema.services.name, barberName: schema.barbers.name })
      .from(schema.appointments)
      .innerJoin(schema.services, eq(schema.services.id, schema.appointments.serviceId))
      .innerJoin(schema.barbers, eq(schema.barbers.id, schema.appointments.barberId))
      .where(
        and(
          eq(schema.appointments.shopId, shop.id),
          gte(schema.appointments.startsAt, bakuToUtc(date, 0)),
          lt(schema.appointments.startsAt, bakuToUtc(addDays(date, 1), 0)),
          ne(schema.appointments.status, "cancelled"),
          ctx.barberId ? eq(schema.appointments.barberId, ctx.barberId) : undefined,
        ),
      )
      .orderBy(asc(schema.appointments.startsAt)),
    db.$count(schema.barbers, and(eq(schema.barbers.shopId, shop.id), eq(schema.barbers.active, true))),
    db.$count(schema.services, and(eq(schema.services.shopId, shop.id), eq(schema.services.active, true))),
    db.select().from(schema.customerFlags).where(and(eq(schema.customerFlags.shopId, shop.id), eq(schema.customerFlags.flagged, true))),
  ]);
  const flagged = new Set(flags.map((f) => f.phone));
  const needsSetup = ctx.isOwner && (barberCount === 0 || serviceCount === 0);

  return (
    <div className="space-y-10">
      {ctx.isOwner && shop.lat == null && (
        <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-accent bg-accent-soft p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="font-display text-[1.625rem] leading-tight text-accent">{t.dash.pinMissingTitle}</h2>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed">{t.dash.pinMissingText}</p>
          </div>
          <Link href="/dashboard/settings#location" className="btn shrink-0">{t.dash.pinMissingCta}</Link>
        </section>
      )}
      {needsSetup && (
        <section className="rounded-3xl bg-accent p-7 text-paper sm:p-10">
          <h2 className="section-title">{t.dash.setupTitle}</h2>
          <ol className="mt-5">
            {[
              { href: "/dashboard/services", label: t.dash.setupServices, done: serviceCount > 0 },
              { href: "/dashboard/barbers", label: t.dash.setupBarbers, done: barberCount > 0 },
              { href: "/dashboard/hours", label: t.dash.setupHours, done: false },
            ].map((s, i) => (
              <li key={s.href} className="border-t border-white/25">
                <Link href={s.href} className={`flex min-h-16 items-center gap-5 py-3 focus-visible:outline-paper ${s.done ? "text-on-accent line-through" : "underline-offset-4 hover:underline"}`}>
                  <span className="w-6 shrink-0 font-display text-2xl leading-none">
                    {s.done ? <Icon d="M5 12.5l4.5 4.5L19 7.5" /> : i + 1}
                  </span>
                  <span className="flex-1">{s.label}</span>
                  {!s.done && <Icon d={RIGHT} />}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between gap-4 pb-6">
          <div>
            <h2 className="section-title">
              {t.weekdays[weekdayOf(date)]}, <span className="whitespace-nowrap">{formatDay(date, locale)}</span>
            </h2>
            {date === bakuToday() && <p className="mt-1 text-[15px] text-muted">{t.dash.today}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            <Link href={`/dashboard?date=${addDays(date, -1)}`} className="btn-ghost h-12 w-12 px-0" aria-label={t.dash.prevDay}>
              <Icon d={LEFT} />
            </Link>
            <Link href={`/dashboard?date=${addDays(date, 1)}`} className="btn-ghost h-12 w-12 px-0" aria-label={t.dash.nextDay}>
              <Icon d={RIGHT} />
            </Link>
          </div>
        </div>

        {appts.length === 0 ? (
          <p className="border-t border-line py-10 text-[17px] text-muted">{t.dash.noAppointments}</p>
        ) : (
          <ul className="border-t border-line">
            {appts.map(({ a, serviceName, barberName }) => (
              <li key={a.id} className="grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-4 border-b border-line py-5 lg:grid-cols-[6.5rem_1.1fr_1fr_auto] lg:items-center lg:gap-x-8">
                <div className="font-display text-[1.75rem] leading-tight tracking-[-0.01em]">{bakuHhmm(a.startsAt)}</div>
                <div className="min-w-0">
                  <div className="font-semibold">{a.customerName || formatAzPhone(a.customerPhone)}</div>
                  {a.customerName && <a href={`tel:${a.customerPhone}`} className="text-[15px] text-muted transition-colors duration-300 hover:text-accent">{formatAzPhone(a.customerPhone)}</a>}
                  {flagged.has(a.customerPhone) && <div className="text-sm font-semibold text-bad">{t.dash.flagged}</div>}
                </div>
                <div className="col-start-2 text-[15px] lg:col-start-auto">
                  <div>{serviceName}, {formatAzn(a.price + a.homeVisitFee)}</div>
                  <div className="text-muted">
                    {barberName}
                    {a.depositAmount > 0 && `, ${t.pay.title.toLocaleLowerCase(locale)} ${formatAzn(a.depositAmount)}${a.depositPaidAt ? "" : " …"}`}
                  </div>
                  {a.atHome && (
                    <div className="mt-2">
                      <span className="font-semibold text-accent">{t.dash.homeVisit}</span>
                      <span className="block break-words">{a.homeAddress}</span>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${a.homeAddress}, ${regionName(shop.city, "az")}, Azərbaycan`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="link text-sm"
                      >
                        {t.dash.openMap}
                      </a>
                    </div>
                  )}
                </div>
                <div className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1 lg:justify-end">
                  {a.status === "booked" ? (
                    <>
                      <StatusButton id={a.id} date={date} status="completed" label={t.dash.markCompleted} />
                      <StatusButton id={a.id} date={date} status="no_show" label={t.dash.markNoShow} danger />
                      <StatusButton id={a.id} date={date} status="cancelled" label={t.dash.cancelAppt} quiet />
                    </>
                  ) : (
                    <>
                      <span className={`text-sm font-semibold ${a.status === "completed" ? "text-ok" : a.status === "no_show" ? "text-bad" : "text-warn"}`}>{t.status[a.status]}</span>
                      {a.status !== "pending_payment" && <StatusButton id={a.id} date={date} status="booked" label={t.dash.undo} quiet />}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatusButton({ id, date, status, label, danger, quiet }: { id: number; date: string; status: string; label: string; danger?: boolean; quiet?: boolean }) {
  return (
    <form action={setAppointmentStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="status" value={status} />
      <button className={`btn-ghost btn-sm ${danger ? "text-bad hover:border-bad hover:text-bad" : ""} ${quiet ? "border-transparent text-muted" : ""}`}>{label}</button>
    </form>
  );
}

const LEFT = "M15 5l-7 7 7 7";
const RIGHT = "M9 5l7 7-7 7";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
