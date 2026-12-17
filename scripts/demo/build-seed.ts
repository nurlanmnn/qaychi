/**
 * Builds scripts/demo/seed.sql: clearly fake demo data for Qaychi.
 *
 *   npx tsx scripts/demo/build-seed.ts     # rewrite seed.sql after editing this file
 *   npm run db:demo                        # load it into DATABASE_URL
 *   npm run db:demo -- --remove            # take it out again
 *
 * Everything demo lives in a fixed id range (shops, barbers and services
 * 900000-900999) and uses phone numbers +994 50 000 xx xx, so it can be
 * removed without touching real shops. Bookings are generated inside
 * Postgres relative to the day the seed runs (3 weeks back, 2 weeks ahead),
 * so re-running it later gives fresh upcoming bookings.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { isRegion } from "../../src/lib/regions";

type Lang = "az" | "ru" | "en";
type Tier = 1 | 2 | 3; // price level

type ShopDef = {
  slug: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  lang: Lang;
  tier: Tier;
  description: string;
  barbers: string[]; // first barber is the owner when solo
  hours: "std" | "long" | "short" | "sundayOff";
  deposit?: ["fixed" | "percent" | "full", number];
  home?: { fee: number; area: string };
  kids?: boolean;
};

const SHOPS: ShopDef[] = [
  // Baku
  { slug: "demo-kral-berber", name: "Kral Bərbər", city: "baku", address: "Nizami küç. 64, Səbail", lat: 40.3729, lng: 49.8412, lang: "az", tier: 3,
    description: "Fəvvarələr meydanının yanında klassik kişi bərbərxanası. Qəhvə bizdən. (Demo)", barbers: ["Elvin M.", "Rauf Ə.", "Kamran H.", "Tural S."], hours: "long", deposit: ["fixed", 500] },
  { slug: "demo-old-city-barbers", name: "Old City Barbers", city: "baku", address: "Kiçik Qala küç. 12, İçərişəhər", lat: 40.3662, lng: 49.8355, lang: "en", tier: 3,
    description: "Hot towel shaves inside the Old City walls. English, Azerbaijani and Russian spoken. (Demo)", barbers: ["Orkhan B.", "Ramil J.", "Sabuhi K."], hours: "std", deposit: ["percent", 30] },
  { slug: "demo-fade-house", name: "Fade House", city: "baku", address: "Atatürk pr. 21, Nərimanov", lat: 40.4031, lng: 49.8689, lang: "az", tier: 2,
    description: "Fade, skin fade və müasir kəsimlər. Gənclik metrosundan 5 dəqiqə. (Demo)", barbers: ["Nicat Q.", "Emin R.", "Fərid A.", "Vüsal T.", "Cavid N."], hours: "long", deposit: ["fixed", 300] },
  { slug: "demo-barbershop-28", name: "Барбершоп 28", city: "baku", address: "ул. 28 Мая 3, Насими", lat: 40.3794, lng: 49.8489, lang: "ru", tier: 2,
    description: "Мужские стрижки и борода у метро 28 Мая. Без очередей, по записи. (Демо)", barbers: ["Руслан К.", "Анар М.", "Мурад Г."], hours: "std" },
  { slug: "demo-usta-ramin", name: "Usta Ramin", city: "baku", address: "Şərifzadə küç. 140, Yasamal", lat: 40.3858, lng: 49.8146, lang: "az", tier: 1,
    description: "25 illik təcrübə. Sadə, səliqəli, sərfəli. Tək işləyirəm. (Demo)", barbers: ["Ramin Ə."], hours: "sundayOff" },
  { slug: "demo-white-city-grooming", name: "White City Grooming", city: "baku", address: "Ağ Şəhər bulvarı 8, Xətai", lat: 40.3772, lng: 49.8891, lang: "en", tier: 3,
    description: "Premium grooming in White City. Home visits across central Baku. (Demo)", barbers: ["Elnur S.", "Rashad V.", "Samir I."], hours: "long",
    deposit: ["full", 0], home: { fee: 2000, area: "Central Baku: Xətai, Nərimanov, Nəsimi, Səbail" } },
  { slug: "demo-genclik-qayci", name: "Gənclik Qayçı", city: "baku", address: "Fətəli Xan Xoyski pr. 33, Nərimanov", lat: 40.4006, lng: 49.8516, lang: "az", tier: 2,
    description: "Ailəvi bərbərxana: kişilər, yeniyetmələr və uşaqlar üçün. (Demo)", barbers: ["Ülvi H.", "Pərviz C.", "Aysel B."], hours: "std", kids: true },
  { slug: "demo-borodach-baku", name: "Бородач", city: "baku", address: "пр. Гусейн Джавида 25, Ясамал", lat: 40.3756, lng: 49.8148, lang: "ru", tier: 2,
    description: "Всё про бороду: моделирование, камуфляж седины, королевское бритьё. (Демо)", barbers: ["Заур Д.", "Эльшан Ф.", "Тогрул А.", "Сеймур Б."], hours: "long", deposit: ["percent", 50] },
  { slug: "demo-ehmedli-barber", name: "Əhmədli Barber", city: "baku", address: "Ə. Quliyev küç. 5, Əhmədli", lat: 40.3851, lng: 49.9532, lang: "az", tier: 1,
    description: "Metro yanında, hər gün açığıq. (Demo)", barbers: ["Mirzə K.", "Rüstəm O."], hours: "long" },
  { slug: "demo-port-baku-barbers", name: "Port Baku Barbers", city: "baku", address: "Neftçilər pr. 153, Nərimanov", lat: 40.3747, lng: 49.8603, lang: "en", tier: 3,
    description: "Sea-view chairs, espresso and sharp fades. (Demo)", barbers: ["Turan Y.", "Kenan Z.", "Ilkin P.", "Javid O."], hours: "std", deposit: ["fixed", 1000],
    home: { fee: 3000, area: "Baku city, up to 10 km from Port Baku" } },
  { slug: "demo-bineqedi-berber", name: "Binəqədi Bərbər", city: "baku", address: "Binəqədi şossesi 77", lat: 40.4655, lng: 49.8274, lang: "az", tier: 1,
    description: "Qonşuluq bərbəri. Növbəsiz, vaxtında. (Demo)", barbers: ["Akif R.", "Habil M."], hours: "sundayOff", home: { fee: 1000, area: "Binəqədi və 9-cu mikrorayon" } },
  { slug: "demo-hazi-aslanov-barber", name: "Барбер Ази Асланов", city: "baku", address: "ул. Ахмед Раджабли 2, Хатаи", lat: 40.3734, lng: 49.9518, lang: "ru", tier: 1,
    description: "Недорого и аккуратно. Детские стрижки по будням. (Демо)", barbers: ["Игорь П.", "Видади С."], hours: "std", kids: true },
  { slug: "demo-baki-gentlemen", name: "Bakı Gentlemen's Club", city: "baku", address: "Üzeyir Hacıbəyov küç. 40, Səbail", lat: 40.3706, lng: 49.8466, lang: "az", tier: 3,
    description: "Ülgüclə təraş, isti dəsmal, viski. Əvvəlcədən yazılış. (Demo)", barbers: ["Ruslan H.", "Teymur V.", "Şahin E."], hours: "short", deposit: ["percent", 20] },
  // Absheron
  { slug: "demo-xirdalan-style", name: "Xırdalan Style", city: "khirdalan", address: "Heydər Əliyev pr. 9, Xırdalan", lat: 40.4483, lng: 49.7551, lang: "az", tier: 1,
    description: "Xırdalanın mərkəzində müasir kəsimlər. (Demo)", barbers: ["Elşad N.", "Coşqun İ."], hours: "std" },
  { slug: "demo-sumqayit-barber", name: "Sumqayıt Barber Club", city: "sumgait", address: "Sülh küç. 18, Sumqayıt", lat: 40.5893, lng: 49.6689, lang: "az", tier: 2,
    description: "Dənizkənarı bulvarın yaxınlığında. (Demo)", barbers: ["Yusif T.", "Nurlan Ş.", "Bəxtiyar A."], hours: "long", deposit: ["fixed", 300] },
  { slug: "demo-sumgait-master", name: "Мастер Сумгаит", city: "sumgait", address: "пр. Низами 41, Сумгаит", lat: 40.5952, lng: 49.6543, lang: "ru", tier: 1,
    description: "Классика и современные стрижки. Работаю один. (Демо)", barbers: ["Алексей Р."], hours: "sundayOff" },
  // Regions
  { slug: "demo-gence-berberxana", name: "Gəncə Bərbərxana", city: "ganja", address: "Cavadxan küç. 21, Gəncə", lat: 40.6826, lng: 46.3612, lang: "az", tier: 2,
    description: "Gəncənin mərkəzində, Cavadxan küçəsində. (Demo)", barbers: ["Rəşad G.", "Əli M.", "Taleh V."], hours: "std", deposit: ["fixed", 200] },
  { slug: "demo-ganja-fade", name: "Ganja Fade Studio", city: "ganja", address: "Atatürk pr. 60, Ganja", lat: 40.6893, lng: 46.3721, lang: "en", tier: 1,
    description: "Fades, tapers and beard work. (Demo)", barbers: ["Fuad K.", "Arzu Q."], hours: "long", kids: true },
  { slug: "demo-seki-usta", name: "Şəki Usta", city: "shaki", address: "M.F. Axundzadə pr. 112, Şəki", lat: 41.1985, lng: 47.1696, lang: "az", tier: 1,
    description: "Xan sarayına yaxın, köhnə usul bərbər. (Demo)", barbers: ["Qəhrəman Ş."], hours: "sundayOff" },
  { slug: "demo-lenkeran-barber", name: "Lənkəran Barber", city: "lankaran", address: "H. Aslanov küç. 30, Lənkəran", lat: 38.7542, lng: 48.8517, lang: "az", tier: 1,
    description: "Lənkəranda yazılışla işləyən ilk bərbərxana. (Demo)", barbers: ["Elxan T.", "Mübariz Ə."], hours: "std", home: { fee: 1000, area: "Lənkəran şəhəri" } },
  { slug: "demo-quba-barber", name: "Губа Барбер", city: "guba", address: "ул. Гейдара Алиева 15, Губа", lat: 41.3619, lng: 48.5131, lang: "ru", tier: 1,
    description: "Стрижки и бритьё в центре Губы. (Демо)", barbers: ["Эмиль Ш.", "Расим К."], hours: "sundayOff" },
  { slug: "demo-mingecevir-berber", name: "Mingəçevir Bərbər", city: "mingachevir", address: "Dilarə Əliyeva küç. 7, Mingəçevir", lat: 40.7714, lng: 47.0492, lang: "az", tier: 1,
    description: "Kür sahilində rahat bərbərxana. (Demo)", barbers: ["Sənan H.", "Vasif İ."], hours: "std", deposit: ["full", 0] },
  { slug: "demo-qebele-resort-barber", name: "Qəbələ Resort Barber", city: "gabala", address: "Qəbələ şossesi, Qəbələ", lat: 40.9822, lng: 47.8461, lang: "en", tier: 2,
    description: "Barber for hotel guests and locals. Home and hotel visits. (Demo)", barbers: ["Ilgar M.", "Natig A."], hours: "short", home: { fee: 1500, area: "Gabala town and nearby hotels" } },
  { slug: "demo-naxcivan-berber", name: "Naxçıvan Bərbər", city: "nakhchivan", address: "Atatürk küç. 4, Naxçıvan", lat: 39.2092, lng: 45.4125, lang: "az", tier: 1,
    description: "Naxçıvan şəhərinin mərkəzində. (Demo)", barbers: ["Həsən Ə.", "Fikrət N."], hours: "std" },
  { slug: "demo-shamakhi-barber", name: "Шамахы Барбершоп", city: "shamakhi", address: "ул. Ширваншахов 3, Шамахы", lat: 40.6318, lng: 48.6386, lang: "ru", tier: 1,
    description: "Быстро, чисто, по записи. (Демо)", barbers: ["Валех Г."], hours: "sundayOff" },
];

// [name, minutes, AZN at tier 1, tier 2, tier 3]
const SERVICES: Record<Lang, [string, number, number, number, number][]> = {
  az: [
    ["Saç kəsimi", 30, 8, 15, 25],
    ["Saqqal düzəlişi", 20, 5, 8, 12],
    ["Saç + saqqal", 50, 12, 20, 35],
    ["Fade kəsim", 45, 10, 18, 30],
    ["Ülgüclə təraş", 30, 7, 12, 20],
    ["Saç boyama", 60, 15, 25, 40],
  ],
  ru: [
    ["Мужская стрижка", 30, 8, 15, 25],
    ["Оформление бороды", 20, 5, 8, 12],
    ["Стрижка + борода", 50, 12, 20, 35],
    ["Фейд", 45, 10, 18, 30],
    ["Бритьё опасной бритвой", 30, 7, 12, 20],
    ["Камуфляж седины", 40, 12, 20, 30],
  ],
  en: [
    ["Haircut", 30, 8, 15, 25],
    ["Beard trim", 20, 5, 8, 12],
    ["Haircut + beard", 50, 12, 20, 35],
    ["Skin fade", 45, 10, 18, 30],
    ["Hot towel shave", 30, 7, 12, 20],
    ["Grey blending", 40, 12, 20, 30],
  ],
};
const KIDS: Record<Lang, string> = { az: "Uşaq saç kəsimi", ru: "Детская стрижка", en: "Kids haircut" };

// [weekday 0=Mon..6=Sun] -> [open, close] in minutes, null = closed
const HOURS: Record<ShopDef["hours"], ([number, number] | null)[]> = {
  std: [...Array(6).fill([600, 1260]), [660, 1140]],
  long: Array(7).fill([540, 1320]),
  short: [...Array(5).fill([660, 1200]), [600, 1200], null],
  sundayOff: [...Array(6).fill([540, 1200]), null],
};

// Fake customers. Phones +994 50 000 10 01 to 18 xx; the city decides where they book.
const FIRST = [
  "Aqil", "Babək", "Cəlal", "Dəyanət", "Eldar", "Fərhad", "Günay", "Hikmət", "İlqar", "Kənan", "Leyla", "Məhəmməd", "Nərmin", "Orxan",
  "Pərvin", "Rəna", "Səid", "Tamerlan", "Ümid", "Vüqar", "Xəyal", "Yaşar", "Zəfər", "Amil", "Bəhruz", "Çingiz", "Elmar", "Fəxri",
  "Huseyn", "İsmayıl", "Kamil", "Lalə", "Mətin", "Natiq", "Oqtay", "Rəsul", "Sərxan", "Tofiq", "Ülvi", "Vaqif", "Zaur", "Ayxan",
  "Artyom", "Dmitri", "Sergey", "Maksim", "Nikita", "Pavel", "Tom", "Daniel", "Lukas", "Omar", "Mehmet", "Arif", "Emil", "Ramiz",
];
const INITIALS = "ABCDEFGHİKLMNOPRSTVYZ";
const CUSTOMER_CITIES: [string, number][] = [
  ["baku", 520], ["khirdalan", 25], ["sumgait", 60], ["ganja", 50], ["shaki", 15], ["lankaran", 25], ["guba", 20], ["mingachevir", 20],
  ["gabala", 20], ["nakhchivan", 20], ["shamakhi", 12],
];

const BAKU_STREETS = [
  "Bakıxanov küç. 24, mən. 15", "Azadlıq pr. 112, mən. 48", "Tbilisi pr. 3, mən. 7", "Babək pr. 55, mən. 120", "S. Vurğun küç. 9, mən. 4",
  "Xətai pr. 30, mən. 61", "Nobel pr. 15, mən. 202", "Rəşid Behbudov küç. 70, mən. 9",
];

// Small deterministic RNG so seed.sql only changes when this file does.
let state = 20261217;
const rand = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const pad = (n: number, w: number) => String(n).padStart(w, "0");

const SHOP0 = 900000;
const out: string[] = [];
const shopRows: string[] = [];
const barberRows: string[] = [];
const serviceRows: string[] = [];
const hourRows: string[] = [];
const homeRows: string[] = [];

let barberId = SHOP0;
let serviceId = SHOP0;
let barberPhoneN = 0;

SHOPS.forEach((s, i) => {
  if (!isRegion(s.city)) throw new Error(`unknown region ${s.city}`);
  const id = SHOP0 + i + 1;
  const ownerPhone = `+99450000${pad(i + 1, 4)}`; // +994 50 000 00 01 …
  const [depMode, depVal] = s.deposit ?? ["off", 0];
  shopRows.push(
    `(${id}, ${q(s.slug)}, ${q(s.name)}, ${q(s.city)}, ${q(s.address)}, ${s.lat}, ${s.lng}, ${q(ownerPhone)}, ${q(s.description)}, ${q(ownerPhone)}, '${depMode}', ${depVal}, 15, ${!!s.home}, ${s.home?.fee ?? 0}, 30, ${q(s.home?.area ?? "")}, now() - interval '${60 - i} days')`,
  );
  s.barbers.forEach((name, j) => {
    barberId++;
    barberPhoneN++;
    // Solo shops: the owner is the barber. Others: every barber can log in with their own number.
    const phone = s.barbers.length === 1 ? ownerPhone : `+99450000${pad(100 + barberPhoneN, 4)}`; // +994 50 000 01 xx
    const doesHome = !!s.home && j !== s.barbers.length - 1; // the last barber stays in the shop
    barberRows.push(`(${barberId}, ${id}, ${q(name)}, ${q(phone)}, true, ${doesHome})`);
  });
  const list = SERVICES[s.lang].map(([n, d, ...p]) => [n, d, p[s.tier - 1]] as [string, number, number]);
  if (s.kids) list.splice(1, 0, [KIDS[s.lang], 25, Math.round(list[0][2] * 0.7)]);
  // Smaller shops offer fewer services.
  const count = s.tier === 1 && !s.kids ? 4 : list.length;
  list.slice(0, count).forEach(([n, d, azn]) => {
    serviceId++;
    serviceRows.push(`(${serviceId}, ${id}, ${q(n)}, ${d}, ${azn * 100}, true)`);
  });
  HOURS[s.hours].forEach((h, wd) => {
    hourRows.push(h ? `(${id}, ${wd}, ${h[0]}, ${h[1]}, false)` : `(${id}, ${wd}, 600, 1200, true)`);
  });
});

// Customers are generated in SQL from the name lists, so seed.sql stays small.
let total = 0;
const cityCase = CUSTOMER_CITIES.map(([city, n]) => `WHEN n <= ${(total += n)} THEN ${q(city)}`).join(" ");
const customersSql = `INSERT INTO demo_customers
SELECT n,
  (ARRAY[${FIRST.map(q).join(",")}])[1 + (n * 37) % ${FIRST.length}] || ' ' || substr(${q(INITIALS)}, 1 + (n * 13) % ${INITIALS.length}, 1) || '.',
  '+99450000' || lpad((1000 + n)::text, 4, '0'),
  CASE ${cityCase} END
FROM generate_series(1, ${total}) AS n;
-- One customer to log in as and look around: +994 50 000 99 99.
INSERT INTO demo_customers VALUES (0, 'Demo Müştəri', '+994500009999', 'baku');`;

// A few home visits in the coming days, placed before the grid fills the day.
SHOPS.forEach((s, i) => {
  if (!s.home) return;
  const id = SHOP0 + i + 1;
  for (let k = 0; k < 4; k++) {
    const addr = s.city === "baku" ? pick(BAKU_STREETS) : `${s.address.split(",").pop()!.trim()}, ${pick(["Mərkəz", "Yeni məhəllə", "Sahil"])} ${Math.floor(rand() * 90) + 1}`;
    homeRows.push(`(${id}, ${k + 1}, ${1 + k * 2}, ${q(addr)}, ${s.slug === "demo-white-city-grooming" && k === 0 ? 0 : Math.floor(rand() * 500) + 1})`);
  }
});

out.push(`-- Qaychi demo data. Generated by scripts/demo/build-seed.ts; do not edit by hand.
-- Every row here is fake: shop/barber/service ids 900000-900999, phones +994 50 000 xx xx.
-- Safe to run again: it removes the previous demo data first.
BEGIN;
SELECT setseed(0.17);
${REMOVE_SQL()}
INSERT INTO shops (id, slug, name, city, address, lat, lng, phone, description, owner_phone, deposit_mode, deposit_value, slot_step_min, home_visits, home_visit_fee, home_visit_travel_min, home_visit_area, created_at) VALUES
${shopRows.join(",\n")};
INSERT INTO barbers (id, shop_id, name, phone, active, home_visits) VALUES
${barberRows.join(",\n")};
INSERT INTO services (id, shop_id, name, duration_min, price, active) VALUES
${serviceRows.join(",\n")};
INSERT INTO working_hours (shop_id, weekday, open_min, close_min, closed) VALUES
${hourRows.join(",\n")};

CREATE TEMP TABLE demo_customers (n int, name text, phone text, city text) ON COMMIT DROP;
${customersSql}

CREATE TEMP TABLE demo_today ON COMMIT DROP AS SELECT (now() AT TIME ZONE 'Asia/Baku')::date AS d;

-- Home visits: (shop, nth home barber, days ahead, address, customer n; 0 = demo customer)
CREATE TEMP TABLE demo_home (shop_id int, nth int, days int, address text, cust int) ON COMMIT DROP;
INSERT INTO demo_home VALUES
${homeRows.join(",\n")};

INSERT INTO appointments (shop_id, barber_id, service_id, customer_phone, customer_name, starts_at, ends_at, price, at_home, home_address, home_visit_fee, status, created_at)
SELECT h.shop_id, b.id, sv.id, c.phone, c.name,
       ((t.d + h.days) + interval '13 hours') AT TIME ZONE 'Asia/Baku',
       ((t.d + h.days) + interval '13 hours' + make_interval(mins => sv.duration_min)) AT TIME ZONE 'Asia/Baku',
       sv.price, true, h.address, s.home_visit_fee, 'booked', now() - interval '2 days'
FROM demo_home h
JOIN shops s ON s.id = h.shop_id
CROSS JOIN demo_today t
JOIN LATERAL (SELECT id FROM barbers WHERE shop_id = h.shop_id AND home_visits ORDER BY id OFFSET (h.nth - 1) % GREATEST(1, (SELECT count(*) FROM barbers WHERE shop_id = h.shop_id AND home_visits)) LIMIT 1) b ON true
JOIN LATERAL (SELECT id, price, duration_min FROM services WHERE shop_id = h.shop_id ORDER BY id LIMIT 1) sv ON true
JOIN demo_customers c ON c.n = h.cust
JOIN working_hours wh ON wh.shop_id = h.shop_id AND wh.weekday = extract(isodow FROM t.d + h.days)::int - 1 AND NOT wh.closed;

-- The demo customer: a few past visits and two upcoming bookings in Baku.
INSERT INTO appointments (shop_id, barber_id, service_id, customer_phone, customer_name, starts_at, ends_at, price, status, created_at)
SELECT v.shop_id, b.id, sv.id, '+994500009999', 'Demo Müştəri',
       ((t.d + v.days) + make_interval(mins => v.m)) AT TIME ZONE 'Asia/Baku',
       ((t.d + v.days) + make_interval(mins => v.m + sv.duration_min)) AT TIME ZONE 'Asia/Baku',
       sv.price, v.status::appointment_status, now() - interval '20 days'
FROM (VALUES (${SHOP0 + 1}, -18, 1110, 'completed'), (${SHOP0 + 3}, -11, 1170, 'completed'), (${SHOP0 + 1}, -4, 1050, 'completed'),
             (${SHOP0 + 3}, 2, 1185, 'booked'), (${SHOP0 + 2}, 5, 735, 'booked')) AS v(shop_id, days, m, status)
CROSS JOIN demo_today t
JOIN LATERAL (SELECT id FROM barbers WHERE shop_id = v.shop_id ORDER BY id LIMIT 1) b ON true
JOIN LATERAL (SELECT id, price, duration_min FROM services WHERE shop_id = v.shop_id ORDER BY id LIMIT 1) sv ON true
WHERE NOT EXISTS (
  SELECT 1 FROM appointments a WHERE a.barber_id = b.id AND a.status <> 'cancelled'
    AND a.starts_at < ((t.d + v.days) + make_interval(mins => v.m + sv.duration_min)) AT TIME ZONE 'Asia/Baku'
    AND a.ends_at > ((t.d + v.days) + make_interval(mins => v.m)) AT TIME ZONE 'Asia/Baku'
);

-- Shop bookings: every barber has hourly slots from opening time; each slot is
-- taken with some chance (busier in the evening and on weekends, fewer far ahead).
WITH slot AS (
  SELECT b.shop_id, b.id AS barber_id, day, m,
         random() AS r_take, random() AS r_service, random() AS r_cust, random() AS r_status, random() AS r_offset,
         (day - t.d) AS rel
  FROM barbers b
  CROSS JOIN demo_today t
  CROSS JOIN generate_series(t.d - 21, t.d + 14, interval '1 day') AS g(dayts)
  CROSS JOIN LATERAL (SELECT g.dayts::date AS day) dd
  JOIN working_hours wh ON wh.shop_id = b.shop_id AND wh.weekday = extract(isodow FROM day)::int - 1 AND NOT wh.closed
  CROSS JOIN LATERAL generate_series(wh.open_min, wh.close_min - 60, 60) AS m
  WHERE b.id BETWEEN ${SHOP0} AND ${SHOP0 + 999}
),
chosen AS (
  SELECT s.*,
    (SELECT sv.id FROM services sv WHERE sv.shop_id = s.shop_id
       ORDER BY sv.id OFFSET floor(s.r_service * (SELECT count(*) FROM services WHERE shop_id = s.shop_id)) LIMIT 1) AS service_id
  FROM slot s
  WHERE s.r_take < LEAST(0.85,
          0.32
          + CASE WHEN s.m >= 1020 THEN 0.22 ELSE 0 END
          + CASE WHEN extract(isodow FROM s.day) >= 5 THEN 0.15 ELSE 0 END
          - CASE WHEN s.rel > 0 THEN s.rel * 0.03 ELSE 0 END)
),
priced AS (
  SELECT c.*, sv.price, sv.duration_min,
         c.m + CASE WHEN sv.duration_min <= 45 AND c.r_offset < 0.3 THEN 15 ELSE 0 END AS start_min
  FROM chosen c JOIN services sv ON sv.id = c.service_id
),
timed AS (
  SELECT p.*,
         (p.day + make_interval(mins => p.start_min)) AT TIME ZONE 'Asia/Baku' AS starts_at,
         (p.day + make_interval(mins => p.start_min + p.duration_min)) AT TIME ZONE 'Asia/Baku' AS ends_at
  FROM priced p
),
with_customer AS (
  SELECT tm.*, cu.phone, cu.name
  FROM timed tm
  JOIN shops sh ON sh.id = tm.shop_id
  JOIN LATERAL (
    -- Regulars: customers from the same city, a stable subset per shop.
    SELECT phone, name FROM demo_customers dc
    WHERE dc.city = sh.city AND dc.n > 0
    ORDER BY (dc.n * 7919 + (sh.id % 1000) * 104729) % 1000, dc.n
    OFFSET floor(tm.r_cust * LEAST(150, (SELECT count(*) FROM demo_customers WHERE city = sh.city AND n > 0)))
    LIMIT 1
  ) cu ON true
)
INSERT INTO appointments (shop_id, barber_id, service_id, customer_phone, customer_name, starts_at, ends_at, price, status, created_at)
SELECT w.shop_id, w.barber_id, w.service_id, w.phone, w.name, w.starts_at, w.ends_at, w.price,
  (CASE
     WHEN w.ends_at < now() AND w.r_status < 0.03 THEN 'no_show'
     WHEN w.r_status > 0.92 THEN 'cancelled'
     WHEN w.ends_at < now() THEN 'completed'
     ELSE 'booked'
   END)::appointment_status,
  w.starts_at - make_interval(hours => 2 + floor(w.r_offset * 120)::int)
FROM with_customer w
WHERE NOT EXISTS (
  -- Leave room for the home visits placed above (they block travel time too).
  SELECT 1 FROM appointments a JOIN shops s ON s.id = a.shop_id
  WHERE a.barber_id = w.barber_id AND a.status <> 'cancelled'
    AND a.starts_at - make_interval(mins => CASE WHEN a.at_home THEN s.home_visit_travel_min ELSE 0 END) < w.ends_at
    AND a.ends_at + make_interval(mins => CASE WHEN a.at_home THEN s.home_visit_travel_min ELSE 0 END) > w.starts_at
);

-- No-shows flag the number at that shop.
INSERT INTO customer_flags (shop_id, phone, no_shows, flagged, updated_at)
SELECT shop_id, customer_phone, count(*), true, max(ends_at)
FROM appointments
WHERE shop_id BETWEEN ${SHOP0} AND ${SHOP0 + 999} AND status = 'no_show'
GROUP BY shop_id, customer_phone;

-- Flagged customers who booked again at a shop with a deposit rule paid it upfront.
UPDATE appointments a
SET deposit_amount = CASE s.deposit_mode
      WHEN 'fixed' THEN LEAST(s.deposit_value, a.price)
      WHEN 'percent' THEN round(a.price * s.deposit_value / 100.0)
      WHEN 'full' THEN a.price ELSE 0 END,
    deposit_paid_at = a.created_at + interval '3 minutes',
    payment_ref = 'demo-' || a.id
FROM shops s, customer_flags f
WHERE s.id = a.shop_id AND f.shop_id = a.shop_id AND f.phone = a.customer_phone
  AND s.deposit_mode <> 'off' AND a.status = 'booked' AND a.shop_id BETWEEN ${SHOP0} AND ${SHOP0 + 999};

COMMIT;
`);

function REMOVE_SQL() {
  return `DELETE FROM appointments WHERE shop_id BETWEEN ${SHOP0} AND ${SHOP0 + 999} OR customer_phone LIKE '+99450000%';
DELETE FROM customer_flags WHERE shop_id BETWEEN ${SHOP0} AND ${SHOP0 + 999};
DELETE FROM work_photos WHERE shop_id BETWEEN ${SHOP0} AND ${SHOP0 + 999};
DELETE FROM shops WHERE id BETWEEN ${SHOP0} AND ${SHOP0 + 999};`;
}

const dir = path.dirname(new URL(import.meta.url).pathname);
writeFileSync(path.join(dir, "seed.sql"), out.join("\n"));
writeFileSync(
  path.join(dir, "remove.sql"),
  `-- Removes the Qaychi demo data (ids 900000-900999, phones +994 50 000 xx xx). Real shops are untouched.\nBEGIN;\n${REMOVE_SQL()}\nCOMMIT;\n`,
);
console.log(`seed.sql: ${SHOPS.length} shops, ${barberRows.length} barbers, ${serviceRows.length} services, ${total + 1} customers`);
