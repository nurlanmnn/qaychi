"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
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
type Barber = { id: number; name: string; homeVisits: boolean };

const DAYS_SHOWN = 14;

type StepId = "service" | "barber" | "date" | "details";

export function BookingWidget(props: {
  t: Dict;
  locale: Locale;
  shop: { id: number; name: string };
  /** Set when the shop offers home visits: the fee in qəpik and where they go. */
  home: { fee: number; area: string } | null;
  services: Service[];
  barbers: Barber[];
  closedWeekdays: number[];
  today: string;
  loggedIn: boolean;
}) {
  const { t, locale, shop, home, services, closedWeekdays, today } = props;
  const router = useRouter();
  const [atHome, setAtHome] = useState(false);
  const barbers = atHome ? props.barbers.filter((b) => b.homeVisits) : props.barbers;
  const [serviceId, setServiceId] = useState<number | null>(services.length === 1 ? services[0].id : null);
  const [barberId, setBarberId] = useState<number | null | undefined>(barbers.length === 1 ? barbers[0].id : undefined);
  // Customers can start with the service or with the barber they like. With one barber there is nothing to choose.
  const [order, setOrder] = useState<"service" | "barber">("service");
  const barberFirst = order === "barber" && barbers.length > 1;
  const days = useMemo(
    () => Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i)).filter((d) => !closedWeekdays.includes(weekdayOf(d))),
    [today, closedWeekdays],
  );
  const [date, setDate] = useState(days[0] ?? today);
  const slotKey = `${atHome}|${serviceId}|${barberId}|${date}`;
  const [loaded, setLoaded] = useState<{ key: string; slots: number[] } | null>(null);
  const slots = loaded?.key === slotKey ? loaded.slots : null;
  const [picked, setPicked] = useState<{ key: string; min: number } | null>(null);
  const startMin = picked?.key === slotKey ? picked.min : null;
  const setStartMin = (min: number | null) => setPicked(min == null ? null : { key: slotKey, min });
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [loggedIn, setLoggedIn] = useState(props.loggedIn);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<{ depositAmount: number; payUrl?: string } | null>(null);
  const [pending, start] = useTransition();

  // After each choice, roll the page to the next thing to choose.
  const root = useRef<HTMLElement>(null);
  const [goal, setGoal] = useState<{ step: StepId } | null>(null);
  useEffect(() => {
    const el = goal && root.current?.querySelector(`[data-step="${goal.step}"]`);
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
  }, [goal]);
  const pickPlace = (home: boolean) => {
    if (home === atHome) return;
    setAtHome(home);
    // Keep the chosen barber only if they also work in the new place.
    const next = home ? props.barbers.filter((b) => b.homeVisits) : props.barbers;
    if (next.length === 1) setBarberId(next[0].id);
    else if (barberId != null && !next.some((b) => b.id === barberId)) setBarberId(undefined);
  };
  const pickService = (id: number) => {
    setServiceId(id);
    setGoal({ step: barberId === undefined ? "barber" : "date" });
  };
  const pickBarber = (id: number | null) => {
    setBarberId(id);
    setGoal({ step: serviceId == null ? "service" : "date" });
  };
  const pickDate = (d: string) => {
    setDate(d);
    setGoal({ step: "date" });
  };
  const pickTime = (m: number) => {
    setStartMin(m);
    setGoal({ step: "details" });
  };

  const service = services.find((s) => s.id === serviceId);

  useEffect(() => {
    if (!serviceId || barberId === undefined) return;
    let cancelled = false;
    const key = `${atHome}|${serviceId}|${barberId}|${date}`;
    getSlotsAction({ shopId: shop.id, serviceId, barberId, date, atHome }).then((s) => !cancelled && setLoaded({ key, slots: s }));
    return () => {
      cancelled = true;
    };
  }, [shop.id, serviceId, barberId, date, atHome]);

  const book = () =>
    start(async () => {
      if (!serviceId || startMin == null || barberId === undefined) return;
      setError(undefined);
      if (atHome && address.trim().length < 5) return setError(t.booking.addressShort);
      const res = await bookAction({ shopId: shop.id, serviceId, barberId, date, startMin, name, atHome, address: atHome ? address : undefined });
      if (!res.ok) {
        if (res.error === "login") return setLoggedIn(false);
        if (res.error === "slotTaken") {
          setStartMin(null);
          setLoaded({ key: slotKey, slots: await getSlotsAction({ shopId: shop.id, serviceId, barberId, date, atHome }) });
        }
        return setError(res.error === "slotTaken" ? t.booking.slotTaken : t.common.error);
      }
      setDone({ depositAmount: res.depositAmount, payUrl: res.payUrl });
      router.refresh();
    });

  if (done) {
    const when = fmt(atHome ? t.booking.confirmedHome : t.booking.confirmedText, {
      shop: shop.name,
      date: formatDay(date, locale),
      time: minutesToHhmm(startMin ?? 0),
      address: address.trim(),
    });
    return (
      <div ref={showResult} className="panel unveil p-6 sm:p-8" role="status">
        {done.payUrl ? (
          <>
            <p className="font-display text-5xl leading-none text-accent">{formatAzn(done.depositAmount)}</p>
            <p className="mt-6 leading-relaxed">{fmt(t.booking.depositRequired, { amount: formatAzn(done.depositAmount) })}</p>
            <p className="mt-3 leading-relaxed text-muted">{t.booking.payWithin}</p>
            <Link href={done.payUrl} className="btn mt-7 w-full">{t.booking.payDeposit}</Link>
          </>
        ) : (
          <>
            <h2 className="title">{t.booking.confirmed}</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted">{when}</p>
            <Link href="/me" className="btn-ghost mt-7 w-full">{t.booking.myBookings}</Link>
          </>
        )}
      </div>
    );
  }

  const serviceStep = (
    <Step id="service" title={t.booking.chooseService}>
      <div className="grid gap-2" role="radiogroup" aria-label={t.booking.chooseService}>
        {services.map((s) => {
          const on = s.id === serviceId;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pickService(s.id)}
              className={`press group flex w-full items-center gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-colors ${on ? "border-accent bg-accent-soft" : "border-line hover:border-edge"}`}
            >
              <span className="flex-1">
                <span className={`block font-bold ${on ? "text-accent" : ""}`}>{s.name}</span>
                <span className="mt-0.5 block text-sm text-muted">{s.durationMin} {t.common.minutes}</span>
              </span>
              <span className="font-bold tabular-nums">{formatAzn(s.price)}</span>
              <span
                aria-hidden
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-300 ${on ? "border-accent bg-accent text-paper" : "border-edge text-transparent"}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
            </button>
          );
        })}
      </div>
    </Step>
  );
  const barberStep = (
    <Step id="barber" title={t.booking.chooseBarber}>
      {atHome && props.barbers.length > barbers.length && <p className="mb-3 text-sm text-muted">{t.booking.homeBarbersOnly}</p>}
      <div className="flex flex-wrap gap-2">
        {barbers.length > 1 && (
          <button type="button" onClick={() => pickBarber(null)} aria-pressed={barberId === null} className={`chip ${barberId === null ? "chip-on" : ""}`}>
            {t.booking.anyBarber}
          </button>
        )}
        {barbers.map((b) => (
          <button key={b.id} type="button" onClick={() => pickBarber(b.id)} aria-pressed={barberId === b.id} className={`chip ${barberId === b.id ? "chip-on" : ""}`}>
            {b.name}
          </button>
        ))}
      </div>
    </Step>
  );

  const barberName = barbers.find((b) => b.id === barberId)?.name;
  const say = t.booking.sentence;
  const fee = atHome && home ? home.fee : 0;
  const confirmLabel = service ? `${t.booking.confirm}, ${formatAzn(service.price + fee)}` : t.booking.confirm;

  return (
    <section ref={root} className="panel space-y-8 p-5 pb-6 sm:p-7" aria-label={t.shop.book}>
      {/* The booking, written out as one sentence that grows with each choice. */}
      <h2 className="font-display text-[1.75rem] leading-[1.3] text-muted" aria-live="polite">
        {!service ? (
          t.shop.book
        ) : (
          <>
            <Said key={`s${serviceId}`} text={service.name} />
            {atHome && <Said key="home" text={say.home} plain />}
            {barberId !== undefined && (
              <>
                <Said key={`b${barberId}`} text={barberName ?? say.anyBarber} template={barberName ? say.barber : undefined} plain={!barberName} />
                <Said key={date} text={formatDay(date, locale)} template={say.date} nowrap />
              </>
            )}
            {startMin != null && <Said key={startMin} text={minutesToHhmm(startMin)} template={say.time} />}
          </>
        )}
      </h2>

      {home && (
        <Step title={t.booking.where}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.booking.where}>
            {[false, true].map((h) => (
              <button
                key={String(h)}
                type="button"
                role="radio"
                aria-checked={atHome === h}
                onClick={() => pickPlace(h)}
                className={`press flex min-h-13 flex-col items-start justify-center rounded-2xl border-2 px-4 py-3 text-left text-[15px] ${atHome === h ? "border-accent bg-accent-soft text-accent" : "border-line hover:border-edge"}`}
              >
                <span className="font-bold">{h ? t.booking.atHome : t.booking.atShop}</span>
                {h && <span className="text-sm text-muted">+{formatAzn(home.fee)}</span>}
              </button>
            ))}
          </div>
          {atHome && home.area && <p className="unveil mt-3 text-sm leading-relaxed text-muted">{fmt(t.shop.homeArea, { area: home.area })}</p>}
        </Step>
      )}

      {barbers.length > 1 && (
        <Step title={t.booking.startWith}>
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-wash p-1" role="radiogroup" aria-label={t.booking.startWith}>
            {(["service", "barber"] as const).map((o) => (
              <button
                key={o}
                type="button"
                role="radio"
                aria-checked={order === o}
                onClick={() => setOrder(o)}
                className={`press min-h-11 rounded-xl px-3 text-[15px] font-bold transition-colors ${order === o ? "bg-card text-accent shadow-sm" : "text-muted hover:text-ink"}`}
              >
                {o === "service" ? t.booking.startService : t.booking.startBarber}
              </button>
            ))}
          </div>
        </Step>
      )}

      {barberFirst ? (
        <>
          {barberStep}
          {barberId !== undefined && serviceStep}
        </>
      ) : (
        <>
          {serviceStep}
          {service && barberStep}
        </>
      )}

      {service && barberId !== undefined && (
        <Step id="date" title={t.booking.chooseDate}>
          <div className="-mx-5 flex snap-x scroll-px-5 gap-1.5 overflow-x-auto px-5 py-1 [mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-20px),transparent)] [scrollbar-width:none] sm:-mx-8 sm:scroll-px-8 sm:px-8">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pickDate(d)}
                aria-pressed={d === date}
                className={`press flex h-[3.75rem] w-[3.75rem] shrink-0 snap-start flex-col items-center justify-center rounded-2xl ${d === date ? "bg-accent text-paper" : "bg-wash hover:bg-accent-soft"}`}
              >
                <span className={`text-xs font-semibold ${d === date ? "text-on-accent" : "text-muted"}`}>{t.weekdaysShort[weekdayOf(d)]}</span>
                <span className="text-lg font-extrabold leading-tight tabular-nums">{Number(d.slice(8))}</span>
              </button>
            ))}
          </div>
          <div className="mt-5">
            {slots === null ? (
              // As tall as a full day of times, so the page can already scroll far enough.
              <div className="grid h-[19rem] grid-cols-4 content-start gap-2 overflow-hidden p-1" aria-hidden>
                {Array.from({ length: 24 }, (_, i) => (
                  <div key={i} className="h-11 animate-pulse rounded-xl bg-wash motion-reduce:animate-none" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="note bg-wash text-center text-muted">{t.booking.noSlots}</p>
            ) : (
              <div key={slotKey} role="group" aria-label={t.booking.chooseTime} className="grid max-h-[19rem] grid-cols-4 gap-2 overflow-y-auto p-1 [scrollbar-color:var(--color-edge)_transparent] [scrollbar-width:thin]">
                {slots.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => pickTime(m)}
                    aria-pressed={m === startMin}
                    className={`press h-11 rounded-xl text-[15px] font-bold tabular-nums ${m === startMin ? "bg-accent text-paper" : "bg-wash hover:bg-accent-soft hover:text-accent"}`}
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
        <Step id="details" title={t.booking.yourDetails}>
          <label className="label" htmlFor="bname">
            {t.booking.yourName} <span className="font-normal text-muted">({t.common.optional})</span>
          </label>
          <input id="bname" className="input mb-5" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          {atHome && (
            <div className="mb-5">
              <label className="label" htmlFor="baddress">{t.booking.address}</label>
              <textarea
                id="baddress"
                className="input"
                rows={2}
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={200}
                required
              />
              <p className="mt-2 text-sm leading-relaxed text-muted">{t.booking.addressHint}</p>
              {service && home && (
                <dl className="mt-4 space-y-1 text-[15px]">
                  <div className="flex justify-between gap-4"><dt className="text-muted">{service.name}</dt><dd className="tabular-nums">{formatAzn(service.price)}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-muted">{t.booking.homeFee}</dt><dd className="tabular-nums">{formatAzn(home.fee)}</dd></div>
                </dl>
              )}
            </div>
          )}
          {loggedIn ? (
            <button type="button" className="btn w-full" onClick={book} disabled={pending}>{confirmLabel}</button>
          ) : (
            <PhoneOtp
              t={t}
              submitLabel={confirmLabel}
              onVerified={() => {
                setLoggedIn(true);
                book();
              }}
            />
          )}
        </Step>
      )}

      {error && <p role="alert" className="note bg-bad-soft text-bad">{error}</p>}
    </section>
  );
}

/** The form collapses into a short result, so bring that result back into view. */
function showResult(el: HTMLDivElement | null) {
  el?.scrollIntoView({ block: "start" });
}

/** One phrase of the booking sentence. The chosen value is underlined, the words around it stay quiet. */
function Said({ text, template = "{x}", plain, nowrap }: { text: string; template?: string; plain?: boolean; nowrap?: boolean }) {
  const [before, after] = template.split("{x}");
  return (
    <span className="unveil">
      {plain ? text : (
        <>
          {before}
          <span className={`text-accent underline decoration-1 underline-offset-[6px] ${nowrap ? "whitespace-nowrap" : ""}`}>{text}</span>
          {after}
        </>
      )}
    </span>
  );
}

function Step({ title, children, id }: { title: string; children: React.ReactNode; id?: StepId }) {
  return (
    <div data-step={id} className="unveil scroll-mt-[8vh]">
      <h3 className="mb-3 font-bold">{title}</h3>
      {children}
    </div>
  );
}
