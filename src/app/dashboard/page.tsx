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
      <div className="mx-auto max-w-xl pt-4">
        <h1 className="text-4xl font-black tracking-tight">{t.dash.createShop}</h1>
        <p className="mb-6 mt-2 font-semibold text-muted">{t.dash.createShopText}</p>
        <p className="mb-6 rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-muted">
          {fmt(t.dash.barberNotLinked, { phone: formatAzPhone(ctx.phone) })}
        </p>
        <div className="card rise p-6 sm:p-8">
          <ShopForm t={t} locale={locale} action={createShopAction} withTeam submitLabel={t.dash.createShop} />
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
        <div className="rounded-[28px] bg-accent p-6 text-white">
          <h2 className="text-xl font-black">{t.dash.setupTitle}</h2>
          <ol className="mt-4 space-y-2">
            {[
              { href: "/dashboard/services", label: t.dash.setupServices, done: serviceCount > 0 },
              { href: "/dashboard/barbers", label: t.dash.setupBarbers, done: barberCount > 0 },
              { href: "/dashboard/hours", label: t.dash.setupHours, done: false },
            ].map((s, i) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className={`press flex items-center gap-3 rounded-2xl px-4 py-3 font-bold ${s.done ? "bg-white/10 text-white/60 line-through" : "bg-white text-ink hover:bg-accent-soft"}`}
                >
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black ${s.done ? "bg-white/20" : "bg-accent-soft text-accent"}`}>
                    {s.done ? "✓" : i + 1}
                  </span>
                  {s.label}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Link href={`/dashboard?date=${addDays(date, -1)}`} className="btn-ghost h-12 w-12 px-0" aria-label={t.dash.prevDay}>
          <Chevron dir="left" />
        </Link>
        <div className="text-center">
          <div className="text-xl font-black">{formatDay(date, locale)}</div>
          <div className="text-sm font-bold text-muted">{date === bakuToday() ? t.dash.today : t.weekdays[weekdayOf(date)]}</div>
        </div>
        <Link href={`/dashboard?date=${addDays(date, 1)}`} className="btn-ghost h-12 w-12 px-0" aria-label={t.dash.nextDay}>
          <Chevron dir="right" />
        </Link>
      </div>

      {appts.length === 0 ? (
        <p className="card p-10 text-center font-semibold text-muted">{t.dash.noAppointments}</p>
      ) : (
        <ul className="space-y-3">
          {appts.map(({ a, serviceName, barberName }) => (
            <li key={a.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex gap-4">
                <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-[20px] bg-accent-soft text-lg font-black tabular-nums text-accent">{bakuHhmm(a.startsAt)}</div>
                <div className="text-sm font-semibold">
                  <div className="text-base font-extrabold">
                    {a.customerName || formatAzPhone(a.customerPhone)}
                    {flagged.has(a.customerPhone) && (
                      <span className="pill ml-2 bg-bad/10 text-bad">{t.dash.flagged}</span>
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
      <button className={`btn-ghost btn-sm ${danger ? "text-bad hover:border-bad/40 hover:text-bad" : ""}`}>{label}</button>
    </form>
  );
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const color =
    status === "completed" ? "bg-[#dff5ec] text-ok" : status === "no_show" ? "bg-bad/10 text-bad" : status === "pending_payment" ? "bg-[#fff0d9] text-warn" : "bg-accent-soft text-accent";
  return <span className={`pill ${color}`}>{label}</span>;
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={dir === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}
