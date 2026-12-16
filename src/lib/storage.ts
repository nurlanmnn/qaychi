import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { isPhotoFile } from "./photos";

/**
 * Where work photos live.
 *
 * With SUPABASE_URL and SUPABASE_SECRET_KEY set, files go to the public
 * Supabase Storage bucket SUPABASE_PHOTO_BUCKET (default "work-photos") and
 * are served straight from Supabase's CDN. Without them (local development)
 * files are written to `.uploads/` in the project and served by /media/….
 */

const BUCKET = process.env.SUPABASE_PHOTO_BUCKET || "work-photos";
const LOCAL_DIR = path.join(process.cwd(), ".uploads");

function supabase() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

function authHeaders(key: string): Record<string, string> {
  // New sb_secret_ keys go in `apikey` only; legacy service_role JWTs also as Bearer.
  return key.startsWith("eyJ") ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key };
}

export async function putPhoto(file: string, bytes: Uint8Array) {
  if (!isPhotoFile(file)) throw new Error("bad photo path");
  const sb = supabase();
  if (!sb) {
    const dest = path.join(LOCAL_DIR, file);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, bytes);
    return;
  }
  const res = await fetch(`${sb.url}/storage/v1/object/${BUCKET}/${file}`, {
    method: "POST",
    headers: { ...authHeaders(sb.key), "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000", "x-upsert": "false" },
    body: bytes as BodyInit,
  });
  if (!res.ok) throw new Error(`photo upload failed: ${res.status} ${await res.text()}`);
}

export async function removePhotos(files: string[]) {
  const safe = files.filter(isPhotoFile);
  if (safe.length === 0) return;
  const sb = supabase();
  if (!sb) {
    await Promise.all(safe.map((f) => rm(path.join(LOCAL_DIR, f), { force: true })));
    return;
  }
  const res = await fetch(`${sb.url}/storage/v1/object/${BUCKET}`, {
    method: "DELETE",
    headers: { ...authHeaders(sb.key), "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: safe }),
  });
  if (!res.ok) console.error("photo delete failed", res.status, await res.text());
}

/** Address a browser loads the picture from. */
export function photoUrl(file: string) {
  const sb = supabase();
  return sb ? `${sb.url}/storage/v1/object/public/${BUCKET}/${file}` : `/media/${file}`;
}

/** For /media/…: the local file, or null when Supabase is in use or the path is not ours. */
export async function readLocalPhoto(file: string) {
  if (supabase() || !isPhotoFile(file)) return null;
  try {
    return await readFile(path.join(LOCAL_DIR, file));
  } catch {
    return null;
  }
}
