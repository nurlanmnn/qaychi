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
        <div className="card rise space-y-4 p-6">
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-[#fff0d9] text-warn">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M3 10h18" /></svg>
          </span>
          <p className="text-lg font-extrabold">{fmt(t.booking.depositRequired, { amount: formatAzn(done.depositAmount) })}</p>
          <p className="font-semibold text-muted">{t.booking.payWithin}</p>
          <Link href={done.payUrl} className="btn w-full">{t.booking.payDeposit}</Link>
        </div>
      );
    }
    return (
      <div className="card rise space-y-4 p-6 text-center">
        <span aria-hidden className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#dff5ec] text-ok">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <h3 className="text-2xl font-black">{t.booking.confirmed}</h3>
        <p className="font-semibold text-muted">
          {fmt(t.booking.confirmedText, { shop: shop.name, date: formatDay(date, locale), time: minutesToHhmm(startMin ?? 0) })}
        </p>
        <Link href="/me" className="btn-ghost w-full">{t.booking.myBookings}</Link>
      </div>
    );
  }

  return (
    <div className="card space-y-6 p-5 sm:p-6">
      <Step title={t.booking.chooseService}>
        <div className="overflow-hidden rounded-3xl border border-line" role="radiogroup" aria-label={t.booking.chooseService}>
          {services.map((s, i) => {
            const on = s.id === serviceId;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setServiceId(s.id)}
                className={`press flex w-full items-center gap-3 px-4 py-3.5 text-left ${i ? "border-t border-line" : ""} ${on ? "bg-accent-soft/70" : "bg-white hover:bg-paper"}`}
              >
                <span
                  aria-hidden
                  className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-300 ${on ? "border-accent bg-accent" : "border-line"}`}
                >
                  <span className={`h-2 w-2 rounded-full bg-white transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${on ? "scale-100" : "scale-0"}`} />
                </span>
                <span className="flex-1">
                  <span className="block font-extrabold">{s.name}</span>
                  <span className="block text-sm font-semibold text-muted">{s.durationMin} {t.common.minutes}</span>
                </span>
                <span className="font-black">{formatAzn(s.price)}</span>
              </button>
            );
          })}
        </div>
      </Step>

      {service && (
        <Step title={t.booking.chooseBarber}>
          <div className="flex flex-wrap gap-2">
            {barbers.length > 1 && (
              <button type="button" onClick={() => setBarberId(null)} aria-pressed={barberId === null} className={`chip rounded-full ${barberId === null ? "chip-on" : ""}`}>
                {t.booking.anyBarber}
              </button>
            )}
            {barbers.map((b) => (
              <button key={b.id} type="button" onClick={() => setBarberId(b.id)} aria-pressed={barberId === b.id} className={`chip rounded-full ${barberId === b.id ? "chip-on" : ""}`}>
                {b.name}
              </button>
            ))}
          </div>
        </Step>
      )}

      {service && barberId !== undefined && (
        <Step title={t.booking.chooseDate}>
          <div className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-3 pt-1 [mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-20px),transparent)] [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDate(d)}
                aria-pressed={d === date}
                className={`chip flex w-[52px] shrink-0 snap-start flex-col items-center gap-0.5 rounded-full px-0 py-2.5 ${d === date ? "chip-on" : ""}`}
              >
                <span className="text-[11px] font-bold opacity-75">{t.weekdaysShort[weekdayOf(d)]}</span>
                <span className="text-lg font-black leading-none">{Number(d.slice(8))}</span>
              </button>
            ))}
          </div>
          <div className="mt-4">
            {slots === null ? (
              <div className="grid grid-cols-4 gap-2" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="h-11 animate-pulse rounded-2xl bg-paper" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="rounded-2xl bg-paper p-4 text-center text-sm font-semibold text-muted">{t.booking.noSlots}</p>
            ) : (
              <div key={slotKey} className="rise grid max-h-64 grid-cols-4 gap-2 overflow-y-auto p-0.5">
                {slots.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStartMin(m)}
                    aria-pressed={m === startMin}
                    className={`chip px-0 tabular-nums ${m === startMin ? "chip-on" : ""}`}
                  >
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
          <div className="mb-4 rounded-3xl bg-accent-soft/70 p-4">
            <div className="flex items-baseline justify-between gap-2 font-black">
              <span>{service.name}</span>
              <span>{formatAzn(service.price)}</span>
            </div>
            <div className="mt-0.5 text-sm font-semibold text-accent-dark">
              {formatDay(date, locale)}, {minutesToHhmm(startMin)}
              {barberId ? `, ${barbers.find((b) => b.id === barberId)?.name}` : ""}
            </div>
          </div>
          <label className="label" htmlFor="bname">
            {t.booking.yourName} <span className="font-semibold text-muted">({t.common.optional})</span>
          </label>
          <input id="bname" className="input mb-4" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          {error && <p className="mb-3 rounded-2xl bg-bad/10 px-4 py-2.5 text-sm font-bold text-bad">{error}</p>}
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
    <div className="rise">
      <h3 className="mb-3 text-[17px] font-black tracking-tight">{title}</h3>
      {children}
    </div>
  );
}
