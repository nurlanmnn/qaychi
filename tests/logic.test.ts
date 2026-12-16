import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeAzPhone, formatAzPhone } from "../src/lib/phone";
import { freeStarts, freeHomeStarts, busyInterval, depositFor } from "../src/lib/slots";
import { bakuToUtc, utcToBaku, weekdayOf, addDays } from "../src/lib/time";
import { parseAzn, formatAzn } from "../src/lib/money";
import { REGIONS } from "../src/lib/regions";
import { isJpeg, isPhotoFile, newPhotoKey, fullFile, thumbFile, clampSide } from "../src/lib/photos";

test("normalizes Azerbaijani mobile numbers", () => {
  assert.equal(normalizeAzPhone("050 123 45 67"), "+994501234567");
  assert.equal(normalizeAzPhone("+994 (55) 123-45-67"), "+994551234567");
  assert.equal(normalizeAzPhone("701234567"), "+994701234567");
  assert.equal(normalizeAzPhone("+994 12 123 45 67"), null); // Baku landline
  assert.equal(normalizeAzPhone("12345"), null);
  assert.equal(formatAzPhone("+994501234567"), "+994 50 123 45 67");
});

test("free start times respect hours, step and bookings", () => {
  const hours = { openMin: 600, closeMin: 720, closed: false }; // 10:00-12:00
  assert.deepEqual(freeStarts(hours, 60, 30, []), [600, 630, 660]);
  assert.deepEqual(freeStarts(hours, 60, 30, [{ start: 630, end: 690 }]), []);
  assert.deepEqual(freeStarts(hours, 30, 30, [{ start: 630, end: 690 }]), [600, 690]);
  assert.deepEqual(freeStarts(hours, 30, 15, [], 650), [660, 675, 690]);
  assert.deepEqual(freeStarts({ ...hours, closed: true }, 30, 15, []), []);
  assert.deepEqual(freeStarts(undefined, 30, 15, []), []);
});

test("home visits keep travel time free on both sides", () => {
  const hours = { openMin: 600, closeMin: 780, closed: false }; // 10:00-13:00
  // 60 min service + 30 min each way: the barber leaves at 10:00 at the earliest and is back by 13:00.
  assert.deepEqual(freeHomeStarts(hours, 60, 30, [], 30), [630, 660, 690]);
  // A shop booking 12:00-12:30 leaves only the 10:30 visit (back at 12:00).
  assert.deepEqual(freeHomeStarts(hours, 60, 30, [{ start: 720, end: 750 }], 30), [630]);
  // A home visit at 11:00-11:30 also blocks 10:30-12:00 for shop bookings.
  const busy = [busyInterval(660, 690, true, 30)];
  assert.deepEqual(busy, [{ start: 630, end: 720 }]);
  assert.deepEqual(freeStarts(hours, 30, 30, busy), [600, 720, 750]);
  assert.deepEqual(busyInterval(660, 690, false, 30), { start: 660, end: 690 });
});

test("deposit rules", () => {
  assert.equal(depositFor("off", 500, 2000), 0);
  assert.equal(depositFor("fixed", 500, 2000), 500);
  assert.equal(depositFor("fixed", 5000, 2000), 2000); // never more than the price
  assert.equal(depositFor("percent", 30, 2000), 600);
  assert.equal(depositFor("full", 0, 2000), 2000);
});

test("Baku time is UTC+4", () => {
  const t = bakuToUtc("2026-12-16", 10 * 60);
  assert.equal(t.toISOString(), "2026-12-16T06:00:00.000Z");
  assert.deepEqual(utcToBaku(t), { date: "2026-12-16", minutes: 600 });
  assert.deepEqual(utcToBaku(new Date("2026-12-16T22:30:00Z")), { date: "2026-12-17", minutes: 150 });
  assert.equal(weekdayOf("2026-12-14"), 0); // Monday
  assert.equal(weekdayOf("2026-12-20"), 6); // Sunday
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("money in qəpik", () => {
  assert.equal(parseAzn("12,5"), 1250);
  assert.equal(parseAzn("abc"), null);
  assert.equal(formatAzn(1500), "15 ₼");
  assert.equal(formatAzn(1250), "12.50 ₼");
});

test("regions have unique slugs", () => {
  const slugs = REGIONS.map((r) => r.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.ok(slugs.includes("baku") && slugs.includes("ganja") && slugs.includes("nakhchivan"));
});

test("work photo keys and files", () => {
  const key = newPhotoKey(12, "0123456789abcdef0123456789abcdef");
  assert.equal(key, "shops/12/0123456789abcdef0123456789abcdef");
  assert.ok(isPhotoFile(fullFile(key)));
  assert.ok(isPhotoFile(thumbFile(key)));
  assert.ok(!isPhotoFile("shops/12/../../etc/passwd"));
  assert.ok(!isPhotoFile("shops/12/abc.jpg")); // too short to be ours
  assert.ok(!isPhotoFile(`${key}.png`));
  assert.throws(() => newPhotoKey(0, "0123456789abcdef"));
  assert.throws(() => newPhotoKey(1, "../x"));
  assert.ok(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])));
  assert.ok(!isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47])));
  assert.equal(clampSide("800"), 800);
  assert.equal(clampSide(99999), 1600);
  assert.equal(clampSide("nope"), 1);
});

import { parseLatLng, directionsUrl, inAzerbaijan, distanceKm } from "../src/lib/geo";

test("map pin: empty means no pin, Azerbaijan only, rounded", () => {
  assert.equal(parseLatLng("", ""), null);
  assert.deepEqual(parseLatLng("40.40930012345", "49.8671"), { lat: 40.4093, lng: 49.8671 });
  assert.deepEqual(parseLatLng("39.2089", "45.4122"), { lat: 39.2089, lng: 45.4122 }); // Naxçıvan
  assert.equal(parseLatLng("40.1792", "44.4991"), "invalid"); // outside the box
  assert.equal(parseLatLng("35.6892", "51.389"), "invalid");
  assert.equal(parseLatLng("40.4", ""), "invalid");
  assert.equal(parseLatLng("abc", "49.8"), "invalid");
  assert.ok(inAzerbaijan(40.6828, 46.3606)); // Gəncə
});

test("directions links open the right app", () => {
  assert.equal(directionsUrl("google", 40.4, 49.8), "https://www.google.com/maps/dir/?api=1&destination=40.4,49.8");
  assert.equal(directionsUrl("waze", 40.4, 49.8), "https://waze.com/ul?ll=40.4,49.8&navigate=yes");
  assert.equal(directionsUrl("yandex", 40.4, 49.8), "https://yandex.com/maps/?rtext=~40.4,49.8&rtt=auto");
});

test("distance between two points in km", () => {
  // Baku to Gəncə is about 300 km in a straight line.
  const d = distanceKm({ lat: 40.4093, lng: 49.8671 }, { lat: 40.6828, lng: 46.3606 });
  assert.ok(d > 290 && d < 305, String(d));
  assert.equal(distanceKm({ lat: 40, lng: 49 }, { lat: 40, lng: 49 }), 0);
});
