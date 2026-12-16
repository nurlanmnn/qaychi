"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n/az";
import { AZ_CENTER, inAzerbaijan } from "@/lib/geo";
import { geocodeAddressAction } from "@/app/dashboard/geo-actions";
import { loadMaplibre, pinElement, mapLocale, MAP_STYLE, type MlMap, type Marker } from "./maplibre";

type Pin = { lat: number; lng: number } | null;
type Note = "found" | "cityOnly" | "notFound" | "noGps" | null;

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Owner sets the shop's pin: find the address, use the phone's location,
 * tap the map, or drag the pin. Writes hidden lat/lng fields for the form.
 */
export function LocationPicker({ t, initial }: { t: Dict; initial: Pin }) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const placeRef = useRef<(p: Pin, zoom?: number) => void>(() => {});
  const [pin, setPin] = useState<Pin>(initial);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState<"find" | "gps" | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadMaplibre().then((ml) => {
      if (cancelled || !box.current) return;
      const map = new ml.Map({
        container: box.current,
        style: MAP_STYLE,
        center: initial ? [initial.lng, initial.lat] : AZ_CENTER,
        zoom: initial ? 16 : 6.2,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        locale: mapLocale(t.map),
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = map;

      const marker = new ml.Marker({ element: pinElement(), anchor: "bottom", draggable: true });
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLngLat();
        if (inAzerbaijan(lat, lng)) setPin({ lat: round(lat), lng: round(lng) });
        else placeRef.current(null);
      });
      markerRef.current = marker;

      placeRef.current = (p, zoom) => {
        setPin(p);
        if (!p) {
          marker.remove();
          return;
        }
        marker.setLngLat([p.lng, p.lat]).addTo(map);
        if (zoom) map.flyTo({ center: [p.lng, p.lat], zoom, duration: 900 });
        else map.easeTo({ center: [p.lng, p.lat], duration: 500 });
      };
      if (initial) marker.setLngLat([initial.lng, initial.lat]).addTo(map);

      map.on("click", (e) => {
        const { lat, lng } = e.lngLat;
        if (!inAzerbaijan(lat, lng)) return;
        setNote(null);
        placeRef.current({ lat: round(lat), lng: round(lng) }, map.getZoom() < 14 ? 16 : undefined);
      });
    });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // The map is created once; later pins move through placeRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function findAddress() {
    const form = box.current?.closest("form");
    const fd = form ? new FormData(form) : null;
    const city = String(fd?.get("city") ?? "");
    const address = String(fd?.get("address") ?? "");
    setBusy("find");
    setNote(null);
    const hit = await geocodeAddressAction(city, address).catch(() => null);
    setBusy(null);
    if (!hit) return setNote("notFound");
    setNote(hit.exact ? "found" : "cityOnly");
    placeRef.current({ lat: round(hit.lat), lng: round(hit.lng) }, hit.exact ? 17 : 13);
  }

  function useGps() {
    if (!navigator.geolocation) return setNote("noGps");
    setBusy("gps");
    setNote(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(null);
        if (!inAzerbaijan(coords.latitude, coords.longitude)) return setNote("noGps");
        placeRef.current({ lat: round(coords.latitude), lng: round(coords.longitude) }, 17);
      },
      () => {
        setBusy(null);
        setNote("noGps");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const noteText =
    note === "found" ? t.dash.mapFound : note === "cityOnly" ? t.dash.mapCityOnly : note === "notFound" ? t.dash.mapNotFound : note === "noGps" ? t.dash.mapNoGps : null;

  return (
    <div>
      <input type="hidden" name="lat" value={pin ? String(pin.lat) : ""} />
      <input type="hidden" name="lng" value={pin ? String(pin.lng) : ""} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={findAddress} disabled={!!busy}>
          {busy === "find" ? t.dash.mapFinding : t.dash.mapFind}
        </button>
        <button type="button" className="btn-ghost btn-sm" onClick={useGps} disabled={!!busy}>
          {t.dash.mapHere}
        </button>
        {pin && (
          <button type="button" className="press btn-sm inline-flex items-center rounded-full text-muted hover:text-bad" onClick={() => { setNote(null); placeRef.current(null); }}>
            {t.dash.mapRemove}
          </button>
        )}
      </div>
      <div ref={box} className="map-frame mt-4 aspect-[4/3] w-full sm:aspect-[16/9]" />
      <p aria-live="polite" className={`mt-3 text-sm leading-relaxed ${note === "notFound" || note === "noGps" ? "text-bad" : "text-muted"}`}>
        {noteText ?? (pin ? `${t.dash.mapPlaced} · ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : t.dash.mapEmpty)}
      </p>
    </div>
  );
}
