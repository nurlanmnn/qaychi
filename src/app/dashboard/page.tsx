import Link from "next/link";
import { and, asc, eq, gte, lt, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { getStaffContext } from "@/lib/access";
import { getI18n } from "@/lib/i18n/server";
import { formatDay } from "@/lib/i18n/format";
import { addDays, bakuHhmm, bakuToUtc, bakuToday, isValidDate, weekdayOf } from "@/lib/time";
import { formatAzPhone } from "@/lib/phone";
import { formatAzn } from "@/lib/money";
import { expireUnpaid } from "@/lib/booking";
import { createShopAction, setAppointmentStatusAction } from "./actions";
import { ShopForm } from "./ShopForm";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const ctx = await getStaffContext();
  const { locale, t } = await getI18n();

  if (!ctx.shop) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-bold">{t.dash.createShop}</h1>
        <p className="mb-6 mt-1 text-muted">{t.dash.createShopText}</p>
        <div className="card p-6">
          <ShopForm t={t} locale={locale} action={createShopAction} submitLabel={t.dash.createShop} />
        </div>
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
    <div className="space-y-6">
      {needsSetup && (
        <div className="card border-accent/40 p-5">
          <h2 className="font-semibold">{t.dash.setupTitle}</h2>
          <ol className="mt-2 list-inside list-decimal space-y-1 text-sm">
            <li className={serviceCount ? "text-muted line-through" : ""}>
              <Link href="/dashboard/services" className="hover:text-accent">{t.dash.setupServices}</Link>
            </li>
            <li className={barberCount ? "text-muted line-through" : ""}>
              <Link href="/dashboard/barbers" className="hover:text-accent">{t.dash.setupBarbers}</Link>
            </li>
            <li>
              <Link href="/dashboard/hours" className="hover:text-accent">{t.dash.setupHours}</Link>
            </li>
          </ol>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href={`/dashboard?date=${addDays(date, -1)}`} className="btn-ghost btn-sm" aria-label={t.dash.prevDay}>←</Link>
        <div className="text-center">
          <div className="font-semibold">{formatDay(date, locale)}</div>
          <div className="text-xs text-muted">{date === bakuToday() ? t.dash.today : t.weekdays[weekdayOf(date)]}</div>
        </div>
        <Link href={`/dashboard?date=${addDays(date, 1)}`} className="btn-ghost btn-sm" aria-label={t.dash.nextDay}>→</Link>
      </div>

      {appts.length === 0 ? (
        <p className="py-8 text-center text-muted">{t.dash.noAppointments}</p>
      ) : (
        <ul className="space-y-2">
          {appts.map(({ a, serviceName, barberName }) => (
            <li key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-4">
                <div className="w-14 shrink-0 text-lg font-bold">{bakuHhmm(a.startsAt)}</div>
                <div className="text-sm">
                  <div className="font-medium">
                    {a.customerName || formatAzPhone(a.customerPhone)}
                    {flagged.has(a.customerPhone) && (
                      <span className="ml-2 rounded bg-bad/10 px-1.5 py-0.5 text-xs text-bad">{t.dash.flagged}</span>
                    )}
                  </div>
                  <a href={`tel:${a.customerPhone}`} className="text-muted hover:text-ink">{formatAzPhone(a.customerPhone)}</a>
                  <div className="text-muted">
                    {serviceName} · {barberName} · {formatAzn(a.price)}
                    {a.depositAmount > 0 && ` · ${a.depositPaidAt ? "✓" : "…"} ${formatAzn(a.depositAmount)}`}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={a.status} label={t.status[a.status]} />
                {a.status === "booked" ? (
                  <>
                    <StatusButton id={a.id} date={date} status="completed" label={t.dash.markCompleted} />
                    <StatusButton id={a.id} date={date} status="no_show" label={t.dash.markNoShow} danger />
                    <StatusButton id={a.id} date={date} status="cancelled" label={t.dash.cancelAppt} />
                  </>
                ) : a.status === "completed" || a.status === "no_show" ? (
                  <StatusButton id={a.id} date={date} status="booked" label={t.dash.undo} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StatusButton({ id, date, status, label, danger }: { id: number; date: string; status: string; label: string; danger?: boolean }) {
  return (
    <form action={setAppointmentStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="status" value={status} />
      <button className={`btn-ghost btn-sm ${danger ? "text-bad hover:border-bad" : ""}`}>{label}</button>
    </form>
  );
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const color =
    status === "completed" ? "bg-ok/10 text-ok" : status === "no_show" ? "bg-bad/10 text-bad" : status === "pending_payment" ? "bg-warn/10 text-warn" : "bg-ink/5 text-ink";
  return <span className={`rounded px-2 py-1 text-xs font-medium ${color}`}>{label}</span>;
}
