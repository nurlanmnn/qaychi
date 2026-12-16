/** Rules for work photos that both the server and the tests use. */

/** Photos one barber (or the shop as a whole) can show. */
export const MAX_PHOTOS_PER_BARBER = 40;
/** Largest file we accept after the browser has shrunk it. */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** Long edge of the full picture and of the thumbnail, in pixels. */
export const FULL_EDGE = 1600;
export const THUMB_EDGE = 640;

/** True when the bytes start like a JPEG file, whatever the upload claimed. */
export function isJpeg(bytes: Uint8Array) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** A storage key nobody can guess: shops/12/k3j9…. */
export function newPhotoKey(shopId: number, random: string) {
  if (!Number.isInteger(shopId) || shopId <= 0) throw new Error("bad shop id");
  if (!/^[a-z0-9]{16,64}$/.test(random)) throw new Error("bad random part");
  return `shops/${shopId}/${random}`;
}

/** Keys we wrote ourselves, so a request can never point outside the photos folder. */
export function isPhotoFile(path: string) {
  return /^shops\/\d+\/[a-z0-9]{16,64}(-s)?\.jpg$/.test(path);
}

export const fullFile = (key: string) => `${key}.jpg`;
export const thumbFile = (key: string) => `${key}-s.jpg`;

/** Width and height sent by the browser, kept to sane numbers for layout. */
export function clampSide(n: unknown) {
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(Math.max(v, 1), FULL_EDGE) : 1;
}
