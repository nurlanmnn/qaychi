"use server";

import { currentPhone } from "@/lib/session";
import { regionName, isRegion } from "@/lib/regions";
import { inAzerbaijan } from "@/lib/geo";

type Hit = { lat: number; lng: number; exact: boolean } | null;

// Nominatim asks apps to cache and stay under one request a second.
const cache = new Map<string, Hit>();
let lastCall = 0;

async function search(q: string): Promise<{ lat: number; lng: number } | null> {
  if (cache.has(q)) return cache.get(q) ?? null;
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q, format: "jsonv2", limit: "1", countrycodes: "az", "accept-language": "az" }).toString();
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Qaychi/0.1 (barber booking for Azerbaijan)", Referer: process.env.NEXT_PUBLIC_SITE_URL ?? "https://qaychi.az" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const [first] = (await res.json()) as { lat: string; lon: string }[];
    if (!first) return null;
    const hit = { lat: Number(first.lat), lng: Number(first.lon) };
    return inAzerbaijan(hit.lat, hit.lng) ? hit : null;
  } catch {
    return null;
  }
}

/**
 * Finds the shop's address on the map. Falls back to the city centre
 * (exact: false) so the owner can drag the pin the rest of the way.
 */
export async function geocodeAddressAction(city: string, address: string): Promise<Hit> {
  if (!(await currentPhone())) return null; // only signed-in owners use this
  if (!isRegion(city)) return null;
  const cityName = regionName(city, "az");
  const street = address.trim().slice(0, 160);
  const key = `${city}|${street.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key) ?? null;

  let hit: Hit = null;
  if (street) {
    const found = await search(`${street}, ${cityName}`);
    if (found) hit = { ...found, exact: true };
  }
  if (!hit) {
    const found = await search(`${cityName}, Azərbaycan`);
    if (found) hit = { ...found, exact: false };
  }
  if (cache.size > 500) cache.clear();
  cache.set(key, hit);
  return hit;
}
