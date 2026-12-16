"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/az";
import { AZ_CENTER } from "@/lib/geo";
import { loadMaplibre, pinElement, mapLocale, MAP_STYLE, type MlMap, type Marker } from "./maplibre";

export type MapShop = { slug: string; name: string; place: string; lat: number; lng: number; price: string | null; distance: string | null };

/** All pinned shops on one map. Tap a pin for a card with the shop. */
export function ShopsMap({ t, shops, me }: { t: Dict; shops: MapShop[]; me: { lat: number; lng: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MlMap | null>(null);
  const ml = useRef<Awaited<ReturnType<typeof loadMaplibre>> | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const [selected, setSelected] = useState<string | null>(null);
  const shop = shops.find((s) => s.slug === selected) ?? null;

  useEffect(() => {
    let cancelled = false;
    let m: MlMap | undefined;
    loadMaplibre().then((lib) => {
      if (cancelled || !box.current) return;
      ml.current = lib;
      m = new lib.Map({
        container: box.current,
        style: MAP_STYLE,
        center: AZ_CENTER,
        zoom: 6.2,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        locale: mapLocale(t.map),
      });
      m.touchZoomRotate.disableRotation();
      m.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
      m.on("click", () => setSelected(null));
      setMap(m);
    });
    return () => {
      cancelled = true;
      m?.remove();
    };
  }, [t]);

  // Pins follow the search results.
  useEffect(() => {
    const lib = ml.current;
    if (!map || !lib) return;
    const all = markers.current;
    for (const [slug, mk] of all) {
      if (!shops.some((s) => s.slug === slug)) {
        mk.remove();
        all.delete(slug);
      }
    }
    for (const s of shops) {
      if (all.has(s.slug)) continue;
      const el = pinElement();
      el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-label", s.name);
      const pick = (e: Event) => {
        e.stopPropagation();
        setSelected(s.slug);
        // Keep the pin above the card that opens at the bottom.
        map.easeTo({ center: [s.lng, s.lat], offset: [0, -90], duration: 500 });
      };
      el.addEventListener("click", pick);
      el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && pick(e));
      all.set(s.slug, new lib.Marker({ element: el, anchor: "bottom" }).setLngLat([s.lng, s.lat]).addTo(map));
    }
    if (me) return; // "Near me" decides the view
    if (shops.length === 1) map.easeTo({ center: [shops[0].lng, shops[0].lat], zoom: 15 });
    else if (shops.length > 1) {
      const b = new lib.LngLatBounds();
      shops.forEach((s) => b.extend([s.lng, s.lat]));
      map.fitBounds(b, { padding: 60, maxZoom: 15, duration: 600 });
    }
  }, [map, shops, me]);

  // Highlight the chosen pin.
  useEffect(() => {
    for (const [slug, mk] of markers.current) mk.getElement().classList.toggle("is-selected", slug === selected);
  }, [selected, shops]);

  // Show "you are here" and centre on it.
  useEffect(() => {
    const lib = ml.current;
    if (!map || !lib || !me) return;
    const el = document.createElement("div");
    el.className = "map-me";
    el.setAttribute("aria-label", t.home.you);
    const you = new lib.Marker({ element: el }).setLngLat([me.lng, me.lat]).addTo(map);
    map.flyTo({ center: [me.lng, me.lat], zoom: 13, duration: 900 });
    return () => {
      you.remove();
    };
  }, [map, me, t]);

  return (
    <div className="map-frame aspect-[4/5] w-full sm:aspect-auto sm:h-[560px]">
      {/* Inline style: MapLibre sets position: relative on its container. */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {shop && (
        <div key={shop.slug} className="unveil absolute inset-x-3 bottom-3 z-10 rounded-xl border border-line bg-white p-5 shadow-[0_8px_30px_rgb(34_20_26/0.14)] sm:inset-x-auto sm:left-4 sm:bottom-4 sm:w-88">
          <button type="button" onClick={() => setSelected(null)} aria-label={t.home.closeCard} className="press absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full text-muted hover:text-accent">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <p className="pr-8 font-display text-[1.5rem] leading-snug">{shop.name}</p>
          <p className="mt-1 text-[15px] text-muted">{shop.place}</p>
          {(shop.price || shop.distance) && (
            <p className="mt-3 flex gap-4 text-[15px]">
              {shop.price && <span className="font-medium text-accent">{shop.price}</span>}
              {shop.distance && <span className="text-muted">{shop.distance}</span>}
            </p>
          )}
          <Link href={`/s/${shop.slug}`} className="btn btn-sm mt-4 w-full">{t.home.openShop}</Link>
        </div>
      )}
    </div>
  );
}
