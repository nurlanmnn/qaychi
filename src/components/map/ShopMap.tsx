"use client";

import { useEffect, useRef } from "react";
import type { Dict } from "@/lib/i18n/az";
import { loadMaplibre, pinElement, mapLocale, MAP_STYLE, type MlMap } from "./maplibre";

/** Read-only map with the shop's pin. One finger scrolls the page; two fingers move the map. */
export function ShopMap({ lat, lng, label, strings }: { lat: number; lng: number; label: string; strings: Dict["map"] }) {
  const box = useRef<HTMLDivElement>(null);
  const words = JSON.stringify(strings); // stable across refreshes, unlike the object

  useEffect(() => {
    let map: MlMap | undefined;
    let cancelled = false;
    loadMaplibre().then((ml) => {
      if (cancelled || !box.current) return;
      map = new ml.Map({
        container: box.current,
        style: MAP_STYLE,
        center: [lng, lat],
        zoom: 15.5,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        locale: mapLocale(JSON.parse(words)),
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      new ml.Marker({ element: pinElement(), anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng, words]);

  return <div ref={box} role="img" aria-label={label} className="map-frame aspect-[16/10] w-full" />;
}
