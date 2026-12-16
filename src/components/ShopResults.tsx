"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/lib/i18n/az";
import type { Locale } from "@/lib/i18n/config";
import { fmt } from "@/lib/i18n/format";
import { distanceKm, inAzerbaijan } from "@/lib/geo";
import { ShopsMap } from "./map/ShopsMap";

export type ResultShop = { id: number; slug: string; name: string; place: string; lat: number | null; lng: number | null; price: string | null; homeVisits: boolean };
type Me = { lat: number; lng: number };

// The chosen view lasts for the visit, so "back" from a shop returns to the map.
const VIEW_KEY = "qaychi_view";
const listeners = new Set<() => void>();
const viewStore = {
  subscribe: (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn)),
  get: () => (sessionStorage.getItem(VIEW_KEY) === "map" ? "map" : "list") as "list" | "map",
  set: (v: "list" | "map") => {
    sessionStorage.setItem(VIEW_KEY, v);
    listeners.forEach((fn) => fn());
  },
};

/** Search results as a list or a map, optionally sorted by distance from the visitor. */
export function ShopResults({ t, locale, shops, emptyText }: { t: Dict; locale: Locale; shops: ResultShop[]; emptyText: string }) {
  const view = useSyncExternalStore(viewStore.subscribe, viewStore.get, () => "list" as const);
  const [me, setMe] = useState<Me | null>(null);
  const [locating, setLocating] = useState(false);
  const [failed, setFailed] = useState(false);

  const choose = viewStore.set;

  const km = useMemo(() => new Intl.NumberFormat(locale === "az" ? "az-Latn-AZ" : locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }), [locale]);
  const rows = useMemo(() => {
    const withDistance = shops.map((s) => ({ ...s, km: me && s.lat != null && s.lng != null ? distanceKm(me, { lat: s.lat, lng: s.lng }) : null }));
    if (!me) return withDistance;
    // Nearest first; shops without a pin go last, in their usual order.
    return withDistance.map((s, i) => ({ s, i })).sort((a, b) => (a.s.km ?? Infinity) - (b.s.km ?? Infinity) || a.i - b.i).map(({ s }) => s);
  }, [shops, me]);
  const label = (d: number | null) => (d == null ? null : fmt(t.home.km, { x: km.format(d < 0.1 ? 0.1 : d) }));

  function nearMe() {
    if (me) return setMe(null);
    setFailed(false);
    if (!navigator.geolocation) return setFailed(true);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        // Outside Azerbaijan "nearest" means nothing here; treat it as no location.
        if (!inAzerbaijan(coords.latitude, coords.longitude)) return setFailed(true);
        setMe({ lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setLocating(false);
        setFailed(true);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
    );
  }

  const pinned = rows.filter((s) => s.lat != null && s.lng != null);
  const unpinned = rows.length - pinned.length;
  // A stable list, so the map only refits when the results really change.
  const mapShops = useMemo(
    () => rows.flatMap((s) => (s.lat != null && s.lng != null ? [{ slug: s.slug, name: s.name, place: s.place, lat: s.lat, lng: s.lng, price: s.price, distance: label(s.km) }] : [])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, km],
  );

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={nearMe}
          aria-pressed={!!me}
          disabled={locating}
          className={`press inline-flex min-h-11 items-center gap-2 rounded-full border px-5 text-[15px] font-medium ${me ? "border-accent bg-accent text-white" : "border-edge bg-white hover:border-accent hover:text-accent"}`}
        >
          <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
            <circle cx="12" cy="10" r="2.3" />
          </svg>
          {locating ? t.home.locating : t.home.nearMe}
        </button>
        <div role="group" aria-label={t.home.view} className="inline-flex rounded-full border border-edge p-1">
          {(["list", "map"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => choose(v)}
              className={`press min-h-9 rounded-full px-5 text-[15px] ${view === v ? "bg-accent text-white" : "text-ink hover:text-accent"}`}
            >
              {v === "list" ? t.home.list : t.home.map}
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className={`mb-6 min-h-6 text-sm ${failed ? "text-bad" : "text-muted"}`}>
        {failed ? t.home.noLocation : me ? t.home.nearestFirst : ""}
      </p>

      {rows.length === 0 ? (
        <p className="border-t border-line pt-10 text-center text-muted">{emptyText}</p>
      ) : view === "map" ? (
        <div>
          <ShopsMap
            t={t}
            me={me}
            shops={mapShops}
          />
          {pinned.length === 0 ? (
            <p className="mt-4 text-sm text-muted">{t.home.noPins}</p>
          ) : (
            unpinned > 0 && <p className="mt-4 text-sm text-muted">{fmt(t.home.notOnMap, { n: unpinned })}</p>
          )}
        </div>
      ) : (
        <ul className="directory grid sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((s) => (
            <li key={s.id}>
              <Link href={`/s/${s.slug}`} className="group block h-full py-7">
                <span className="block font-display text-[1.625rem] font-medium leading-snug transition-colors duration-300 group-hover:text-accent">{s.name}</span>
                <span className="mt-1.5 block text-[15px] text-muted">{s.place}</span>
                {(s.price || s.km != null) && (
                  <span className="mt-4 flex gap-4 text-[15px]">
                    {s.price && <span className="font-medium text-accent">{s.price}</span>}
                    {s.km != null && <span className="text-muted">{label(s.km)}</span>}
                  </span>
                )}
                {s.homeVisits && <span className="mt-1 block text-[15px] text-muted">{t.shop.homeVisits}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
