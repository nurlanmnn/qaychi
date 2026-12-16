import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { currentPhone } from "@/lib/session";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";
import { formatAzn } from "@/lib/money";
import { PAYMENT_HOLD_MIN, isHoldExpired } from "@/lib/booking";

/**
 * Test payment page used while PAYMENT_PROVIDER=mock. A real provider will
 * redirect to its own page and confirm through a webhook instead.
 */
export default async function MockPayPage({ params }: PageProps<"/pay/[id]">) {
  if ((process.env.PAYMENT_PROVIDER || "mock") !== "mock") notFound();
  const id = Number((await params).id);
  const phone = await currentPhone();
  if (!phone) redirect(`/login?next=/pay/${id}`);
  const { t } = await getI18n();
  const [appt] = await db
    .select()
    .from(schema.appointments)
    .where(and(eq(schema.appointments.id, id), eq(schema.appointments.customerPhone, phone)));
  if (!appt) notFound();

  async function pay() {
    "use server";
    const p = await currentPhone();
    if (!p) return;
    await db
      .update(schema.appointments)
      .set({ status: "booked", depositPaidAt: new Date(), paymentRef: `mock-${Date.now()}` })
      .where(
        and(
          eq(schema.appointments.id, id),
          eq(schema.appointments.customerPhone, p),
          eq(schema.appointments.status, "pending_payment"),
          isNull(schema.appointments.depositPaidAt),
          gt(schema.appointments.createdAt, new Date(Date.now() - PAYMENT_HOLD_MIN * 60_000)),
        ),
      );
    redirect(`/pay/${id}?done=1`);
  }

  const expired =
    appt.status === "cancelled" ||
    (appt.status === "pending_payment" && isHoldExpired(appt.createdAt));
  const paid = !!appt.depositPaidAt;

  return (
    <div className="mx-auto max-w-sm pt-6 sm:pt-12">
      <div className="card rise space-y-5 p-7">
        <h1 className="text-3xl font-black tracking-tight">{t.pay.title}</h1>
        {!paid && !expired && <p className="text-5xl font-black tracking-tight text-accent">{formatAzn(appt.depositAmount)}</p>}
        {paid ? (
          <p className="rounded-2xl bg-[#dff5ec] px-4 py-3 font-bold text-ok">{t.pay.paid}</p>
        ) : expired ? (
          <p className="rounded-2xl bg-bad/10 px-4 py-3 font-bold text-bad">{t.pay.expired}</p>
        ) : (
          <>
            <p className="rounded-2xl bg-[#fff0d9] px-4 py-3 text-sm font-bold text-warn">{t.pay.mockNote}</p>
            <form action={pay}>
              <button className="btn w-full">{fmt(t.pay.payNow, { amount: formatAzn(appt.depositAmount) })}</button>
            </form>
          </>
        )}
        <Link href="/me" className="btn-ghost w-full">{t.booking.myBookings}</Link>
      </div>
    </div>
  );
}
