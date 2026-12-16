import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentPhone } from "@/lib/session";
import { getI18n } from "@/lib/i18n/server";
import { formatDay } from "@/lib/i18n/format";
import { bakuHhmm, utcToBaku } from "@/lib/time";
import { formatAzn } from "@/lib/money";
import { expireUnpaid } from "@/lib/booking";
import { cancelMyAppointmentAction } from "./actions";

export default async function MyBookingsPage() {
  const phone = await currentPhone();
  if (!phone) redirect("/login?next=/me");
  const { locale, t } = await getI18n();
  await expireUnpaid();

  const rows = await db
    .select({ a: schema.appointments, shopName: schema.shops.name, shopSlug: schema.shops.slug, serviceName: schema.services.name, barberName: schema.barbers.name })
    .from(schema.appointments)
    .innerJoin(schema.shops, eq(schema.shops.id, schema.appointments.shopId))
    .innerJoin(schema.services, eq(schema.services.id, schema.appointments.serviceId))
    .innerJoin(schema.barbers, eq(schema.barbers.id, schema.appointments.barberId))
    .where(eq(schema.appointments.customerPhone, phone))
    .orderBy(desc(schema.appointments.startsAt))
    .limit(100);

  const now = new Date();
  const upcoming = rows.filter((r) => r.a.startsAt > now && (r.a.status === "booked" || r.a.status === "pending_payment")).reverse();
  const past = rows.filter((r) => !upcoming.includes(r));

  const Item = ({ r, canCancel }: { r: (typeof rows)[number]; canCancel: boolean }) => (
    <li className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        <span className="flex w-16 shrink-0 flex-col items-center rounded-[20px] bg-accent-soft py-2 text-accent">
          <span className="text-lg font-black leading-tight tabular-nums">{bakuHhmm(r.a.startsAt)}</span>
        </span>
        <div className="min-w-0">
          <Link href={`/s/${r.shopSlug}`} className="text-[17px] font-extrabold hover:text-accent">{r.shopName}</Link>
          <div className="text-sm font-semibold text-muted">
            {formatDay(utcToBaku(r.a.startsAt).date, locale)}, {r.serviceName}, {r.barberName}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="text-sm font-black">{formatAzn(r.a.price)}</span>
            <StatusPill status={r.a.status} label={t.status[r.a.status]} />
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        {r.a.status === "pending_payment" && <Link href={`/pay/${r.a.id}`} className="btn btn-sm">{t.booking.payDeposit}</Link>}
        {canCancel && (
          <form action={cancelMyAppointmentAction}>
            <input type="hidden" name="id" value={r.a.id} />
            <button className="btn-ghost btn-sm">{t.me.cancel}</button>
          </form>
        )}
      </div>
    </li>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-8 pt-4">
      <h1 className="text-4xl font-black tracking-tight">{t.me.title}</h1>
      {rows.length === 0 && (
        <div className="card p-8 text-center">
          <p className="font-semibold text-muted">{t.me.empty}</p>
          <Link href="/" className="btn mt-5">{t.home.search}</Link>
        </div>
      )}
      {upcoming.length > 0 && (
        <section>
          <h2 className="section-title mb-3 px-1">{t.me.upcoming}</h2>
          <ul className="space-y-3">{upcoming.map((r) => <Item key={r.a.id} r={r} canCancel />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="section-title mb-3 px-1 text-muted">{t.me.past}</h2>
          <ul className="space-y-3 opacity-75">{past.map((r) => <Item key={r.a.id} r={r} canCancel={false} />)}</ul>
        </section>
      )}
    </div>
  );
}

function StatusPill({ status, label }: { status: string; label: string }) {
  const color =
    status === "completed" ? "bg-[#dff5ec] text-ok" : status === "no_show" || status === "cancelled" ? "bg-bad/10 text-bad" : status === "pending_payment" ? "bg-[#fff0d9] text-warn" : "bg-accent-soft text-accent";
  return <span className={`pill ${color}`}>{label}</span>;
}
