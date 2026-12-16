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
    <li className="card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
      <div className="text-sm">
        <Link href={`/s/${r.shopSlug}`} className="font-semibold hover:text-accent">{r.shopName}</Link>
        <div>
          {formatDay(utcToBaku(r.a.startsAt).date, locale)}, {bakuHhmm(r.a.startsAt)} · {r.serviceName} · {r.barberName}
        </div>
        <div className="text-muted">{formatAzn(r.a.price)} · {t.status[r.a.status]}</div>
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
    <div className="mx-auto max-w-2xl space-y-8">
      <h1 className="text-2xl font-bold">{t.me.title}</h1>
      {rows.length === 0 && <p className="text-muted">{t.me.empty}</p>}
      {upcoming.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t.me.upcoming}</h2>
          <ul className="space-y-2">{upcoming.map((r) => <Item key={r.a.id} r={r} canCancel />)}</ul>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold text-muted">{t.me.past}</h2>
          <ul className="space-y-2 opacity-80">{past.map((r) => <Item key={r.a.id} r={r} canCancel={false} />)}</ul>
        </section>
      )}
    </div>
  );
}
