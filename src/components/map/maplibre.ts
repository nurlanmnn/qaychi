"use client";

import type { Map as MlMap, Marker } from "maplibre-gl";
import { MAP_STYLE } from "@/lib/geo";
import type { Dict } from "@/lib/i18n/az";

export type { MlMap, Marker };

/** maplibre-gl is large, so it loads only on pages that show a map. */
export async function loadMaplibre() {
  const [ml] = await Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")]);
  // Copied to public/ by scripts/copy-map-worker.mjs before dev and build.
  ml.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${ml.getVersion()}`);
  return ml;
}

export { MAP_STYLE };

/** MapLibre's own UI strings in the page language. */
export function mapLocale(m: Dict["map"]) {
  return {
    "NavigationControl.ZoomIn": m.zoomIn,
    "NavigationControl.ZoomOut": m.zoomOut,
    "AttributionControl.ToggleAttribution": m.credits,
    "CooperativeGesturesHandler.WindowsHelpText": m.windows,
    "CooperativeGesturesHandler.MacHelpText": m.mac,
    "CooperativeGesturesHandler.MobileHelpText": m.mobile,
  };
}

/** The burgundy pin, drawn in HTML so it stays sharp at any zoom. */
export function pinElement() {
  const el = document.createElement("div");
  el.className = "map-pin";
  el.innerHTML = '<span class="map-pin-head"></span><span class="map-pin-tail"></span>';
  return el;
}
