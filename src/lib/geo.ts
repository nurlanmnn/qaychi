/**
 * Map helpers. Tiles come from OpenFreeMap (free, no key, OpenStreetMap data);
 * address search uses OpenStreetMap's Nominatim, one request per button press.
 */

export const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

/** Generous box around Azerbaijan, Nakhchivan included. */
const AZ_BOUNDS = { south: 38.25, north: 41.95, west: 44.7, east: 50.95 };

export const AZ_CENTER: [number, number] = [47.6, 40.3]; // lng, lat
export const BAKU_CENTER: [number, number] = [49.8671, 40.4093];

export function inAzerbaijan(lat: number, lng: number) {
  return lat >= AZ_BOUNDS.south && lat <= AZ_BOUNDS.north && lng >= AZ_BOUNDS.west && lng <= AZ_BOUNDS.east;
}

/** Reads a lat/lng pair from form text. Both empty means "no pin"; anything else invalid is rejected. */
export function parseLatLng(latText: string, lngText: string): { lat: number; lng: number } | null | "invalid" {
  if (!latText && !lngText) return null;
  const lat = Number(latText);
  const lng = Number(lngText);
  if (!latText || !lngText || !Number.isFinite(lat) || !Number.isFinite(lng) || !inAzerbaijan(lat, lng)) return "invalid";
  // Six decimals is about 10 cm, plenty for a shop door.
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

export type DirectionsApp = "google" | "waze" | "yandex";

export function directionsUrl(app: DirectionsApp, lat: number, lng: number) {
  const ll = `${lat},${lng}`;
  switch (app) {
    case "google":
      return `https://www.google.com/maps/dir/?api=1&destination=${ll}`;
    case "waze":
      return `https://waze.com/ul?ll=${ll}&navigate=yes`;
    case "yandex":
      return `https://yandex.com/maps/?rtext=~${ll}&rtt=auto`;
  }
}

/** Distance in kilometres along the Earth's surface. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
