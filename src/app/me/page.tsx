import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentPhone } from "@/lib/session";
import { getI18n } from "@/lib/i18n/server";
import { fmt, formatDay } from "@/lib/i18n/format";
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
    <li className="grid gap-x-8 gap-y-3 border-b border-line py-6 sm:grid-cols-[7.5rem_1fr_auto] sm:items-center">
      <div className="flex items-baseline gap-3 sm:block">
        <div className={`font-display text-[2rem] leading-none tracking-[-0.01em] ${canCancel ? "text-accent" : "text-muted"}`}>{bakuHhmm(r.a.startsAt)}</div>
        <div className="text-[15px] text-muted sm:mt-2">{formatDay(utcToBaku(r.a.startsAt).date, locale)}</div>
      </div>
      <div className="min-w-0">
        <Link href={`/s/${r.shopSlug}`} className="font-semibold transition-colors duration-300 hover:text-accent">{r.shopName}</Link>
        <div className="mt-1 text-[15px] text-muted">{r.serviceName}, {r.barberName}, {formatAzn(r.a.price + r.a.homeVisitFee)}</div>
        {r.a.atHome && <div className="mt-1 break-words text-[15px] text-muted">{fmt(t.me.atHome, { address: r.a.homeAddress })}</div>}
        <StatusText status={r.a.status} label={t.status[r.a.status]} />
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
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
    <div className="mx-auto max-w-3xl space-y-12">
      <h1 className="title">{t.me.title}</h1>
      {rows.length === 0 && (
        <div className="border-t border-line pt-8">
          <p className="text-[17px] text-muted">{t.me.empty}</p>
          <Link href="/" className="btn mt-6">{t.home.search}</Link>
        </div>
      )}
      {upcoming.length > 0 && (
        <section>
          <h2 className="section-title mb-4">{t.me.upcoming}</h2>
          <ul className="border-t border-line">{upcoming.map((r) => <Item key={r.a.id} r={r} canCancel />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="section-title mb-4">{t.me.past}</h2>
          <ul className="border-t border-line">{past.map((r) => <Item key={r.a.id} r={r} canCancel={false} />)}</ul>
        </section>
      )}
    </div>
  );
}

function StatusText({ status, label }: { status: string; label: string }) {
  const color = status === "completed" || status === "booked" ? "text-ok" : status === "no_show" ? "text-bad" : status === "pending_payment" ? "text-warn" : "text-muted";
  return <div className={`mt-1 text-sm font-semibold ${color}`}>{label}</div>;
}
