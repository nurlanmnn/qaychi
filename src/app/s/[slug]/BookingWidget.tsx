"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSlotsAction, bookAction } from "@/app/booking-actions";
import { PhoneOtp } from "@/components/PhoneOtp";
import { formatAzn } from "@/lib/money";
import { addDays, minutesToHhmm, weekdayOf } from "@/lib/time";
import { fmt, formatDay } from "@/lib/i18n/format";
import type { Dict } from "@/lib/i18n/az";
import type { Locale } from "@/lib/i18n/config";

type Service = { id: number; name: string; durationMin: number; price: number };
type Barber = { id: number; name: string };

const DAYS_SHOWN = 14;

export function BookingWidget(props: {
  t: Dict;
  locale: Locale;
  shop: { id: number; name: string };
  services: Service[];
  barbers: Barber[];
  closedWeekdays: number[];
  today: string;
  loggedIn: boolean;
}) {
  const { t, locale, shop, services, barbers, closedWeekdays, today } = props;
  const router = useRouter();
  const [serviceId, setServiceId] = useState<number | null>(services.length === 1 ? services[0].id : null);
  const [barberId, setBarberId] = useState<number | null | undefined>(barbers.length === 1 ? barbers[0].id : undefined);
  const days = useMemo(
    () => Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i)).filter((d) => !closedWeekdays.includes(weekdayOf(d))),
    [today, closedWeekdays],
  );
  const [date, setDate] = useState(days[0] ?? today);
  const slotKey = `${serviceId}|${barberId}|${date}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: number[] } | null>(null);
  const slots = loaded?.key === slotKey ? loaded.slots : null;
  const [picked, setPicked] = useState<{ key: string; min: number } | null>(null);
  const startMin = picked?.key === slotKey ? picked.min : null;
  const setStartMin = (min: number | null) => setPicked(min == null ? null : { key: slotKey, min });
  const [name, setName] = useState("");
  const [loggedIn, setLoggedIn] = useState(props.loggedIn);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ depositAmount: number; payUrl?: string } | null>(null);
  const [pending, start] = useTransition();

  const service = services.find((s) => s.id === serviceId);

  useEffect(() => {
    if (!serviceId || barberId === undefined) return;
    let cancelled = false;
    const key = `${serviceId}|${barberId}|${date}`;
    getSlotsAction({ shopId: shop.id, serviceId, barberId, date }).then((s) => !cancelled && setLoaded({ key, slots: s }));
    return () => {
      cancelled = true;
    };
  }, [shop.id, serviceId, barberId, date]);

  const book = () =>
    start(async () => {
      if (!serviceId || startMin == null || barberId === undefined) return;
      setError(undefined);
      const res = await bookAction({ shopId: shop.id, serviceId, barberId, date, startMin, name });
      if (!res.ok) {
        if (res.error === "login") return setLoggedIn(false);
        if (res.error === "slotTaken") {
          setStartMin(null);
          setLoaded({ key: slotKey, slots: await getSlotsAction({ shopId: shop.id, serviceId, barberId, date }) });
        }
        return setError(res.error === "slotTaken" ? t.booking.slotTaken : t.common.error);
      }
      setDone({ depositAmount: res.depositAmount, payUrl: res.payUrl });
      router.refresh();
    });

  if (done) {
    if (done.payUrl) {
      return (
        <div className="card space-y-4 p-5">
          <p>{fmt(t.booking.depositRequired, { amount: formatAzn(done.depositAmount) })}</p>
          <p className="text-sm text-muted">{t.booking.payWithin}</p>
          <Link href={done.payUrl} className="btn w-full">{t.booking.payDeposit}</Link>
        </div>
      );
    }
    return (
      <div className="card space-y-3 p-5">
        <h3 className="text-lg font-semibold text-ok">{t.booking.confirmed}</h3>
        <p className="text-sm">
          {fmt(t.booking.confirmedText, { shop: shop.name, date: formatDay(date, locale), time: minutesToHhmm(startMin ?? 0) })}
        </p>
        <Link href="/me" className="btn-ghost w-full">{t.booking.myBookings}</Link>
      </div>
    );
  }

  return (
    <div className="card space-y-5 p-5">
      <Step title={t.booking.chooseService}>
        <div className="space-y-2">
          {services.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setServiceId(s.id)}
              className={`chip flex w-full justify-between text-left ${s.id === serviceId ? "chip-on" : ""}`}
            >
              <span>{s.name} · {s.durationMin} {t.common.minutes}</span>
              <span className="font-semibold">{formatAzn(s.price)}</span>
            </button>
          ))}
        </div>
      </Step>

      {service && (
        <Step title={t.booking.chooseBarber}>
          <div className="flex flex-wrap gap-2">
            {barbers.length > 1 && (
              <button type="button" onClick={() => setBarberId(null)} className={`chip ${barberId === null ? "chip-on" : ""}`}>
                {t.booking.anyBarber}
              </button>
            )}
            {barbers.map((b) => (
              <button key={b.id} type="button" onClick={() => setBarberId(b.id)} className={`chip ${barberId === b.id ? "chip-on" : ""}`}>
                {b.name}
              </button>
            ))}
          </div>
        </Step>
      )}

      {service && barberId !== undefined && (
        <Step title={t.booking.chooseDate}>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDate(d)}
                className={`chip flex min-w-14 flex-col items-center py-1.5 ${d === date ? "chip-on" : ""}`}
              >
                <span className="text-[11px] opacity-80">{t.weekdaysShort[weekdayOf(d)]}</span>
                <span className="font-semibold">{Number(d.slice(8))}</span>
              </button>
            ))}
          </div>
          <div className="mt-3">
            {slots === null ? (
              <div className="h-10 animate-pulse rounded-lg bg-line/60" />
            ) : slots.length === 0 ? (
              <p className="text-sm text-muted">{t.booking.noSlots}</p>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {slots.map((m) => (
                  <button key={m} type="button" onClick={() => setStartMin(m)} className={`chip px-0 ${m === startMin ? "chip-on" : ""}`}>
                    {minutesToHhmm(m)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </Step>
      )}

      {service && startMin != null && (
        <Step title={t.booking.yourDetails}>
          <div className="mb-3 rounded-lg bg-paper p-3 text-sm">
            <div className="font-medium">{service.name} · {formatAzn(service.price)}</div>
            <div className="text-muted">
              {formatDay(date, locale)}, {minutesToHhmm(startMin)}
              {barberId ? ` · ${barbers.find((b) => b.id === barberId)?.name}` : ""}
            </div>
          </div>
          <label className="label" htmlFor="bname">
            {t.booking.yourName} <span className="font-normal text-muted">({t.common.optional})</span>
          </label>
          <input id="bname" className="input mb-3" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          {error && <p className="mb-2 text-sm text-bad">{error}</p>}
          {loggedIn ? (
            <button type="button" className="btn w-full" onClick={book} disabled={pending}>{t.booking.confirm}</button>
          ) : (
            <PhoneOtp
              t={t}
              submitLabel={t.booking.confirm}
              onVerified={() => {
                setLoggedIn(true);
                book();
              }}
            />
          )}
        </Step>
      )}
    </div>
  );
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h3>
      {children}
    </div>
  );
}
