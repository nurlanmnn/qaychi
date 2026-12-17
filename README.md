# Qaychi

Barber appointment booking for Azerbaijan. Azerbaijani (default), English and Russian.

- Customers find a barbershop by city or name, pick a service, barber and time, and confirm with an SMS code sent to their +994 number.
- Any barbershop can sign up on its own (no approval) and manage barbers, services, AZN prices and opening hours.
- Barbers and owners mark bookings as **came** or **no-show**. A no-show flags that phone number **at that shop**. Each shop chooses what flagged numbers must pay upfront next time: nothing, a fixed amount, a percent of the price, or the full price.
- A barber whose number the owner entered can log in and see only their own bookings.
- **Home visits**: a shop can offer them in Settings with a fee (added to the service price), a travel time kept free before and after each visit, and the area it covers. Each barber can be set to "does home visits" or "shop only". Customers pick "At my home" when booking and give their address; the dashboard shows it with a maps link.
- Barbers and owners post **work photos** (Dashboard → Work photos). They show on the shop page, filterable by barber. Photos are shrunk in the browser to 1600px plus a 640px thumbnail before upload.

## Stack

Next.js 16 (App Router, server actions) · TypeScript · Tailwind CSS 4 · Postgres via Drizzle ORM (Supabase in production) · hosted on Vercel.

Times are stored in UTC and shown in Baku time (UTC+4, no daylight saving). Prices are stored in qəpik.

## Run locally

```bash
cp .env.example .env.local      # then edit DATABASE_URL and SESSION_SECRET
npm install
npm run db:migrate              # creates the tables
npm run dev
```

Work photos go to Supabase Storage when `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (a secret or `service_role` key, server-only) are set; the public bucket is `work-photos` (override with `SUPABASE_PHOTO_BUCKET`). Without them, photos are saved in `.uploads/` and served from `/media/…`, which is fine locally but not on Vercel.

With `SMS_PROVIDER=console` codes are printed to the server log, and `DEV_SHOW_OTP=1` also shows them on screen.
When an owner adds a barber with a phone number, the barber gets an invite SMS with the login link. Set `NEXT_PUBLIC_SITE_URL` (e.g. `https://qaychi.az`) in production so that link uses your domain instead of the request host.
**Never set `DEV_SHOW_OTP=1` once real customers use the site**: it lets anyone log in as any number.

```bash
npm test          # unit tests for phone numbers, slots, deposits, Baku time
npm run lint
```

## Demo data

`npm run db:demo` fills `DATABASE_URL` with clearly fake data: 25 barbershops in Baku and 10 other cities (Azerbaijani, Russian and English names), 62 barbers, about 790 customers and roughly 9,000 bookings from 3 weeks ago to 2 weeks ahead, with no-shows, deposits and home visits. Run it again to refresh the dates; `npm run db:demo -- --remove` deletes it. Real shops are never touched: demo rows use ids 900000–900999 and phones `+994 50 000 xx xx`.

With `DEV_SHOW_OTP=1` you can log in as:

- an owner: `50 000 00 01` (Kral Bərbər) … `50 000 00 25`, one per shop in the order of `scripts/demo/build-seed.ts`
- a barber: `50 000 01 01` (Elvin M. at Kral Bərbər) and up
- a customer with past and upcoming bookings: `50 000 99 99`

The data is defined in `scripts/demo/build-seed.ts`, which writes `scripts/demo/seed.sql` (also runnable in the Supabase SQL editor).

## Maps

Owners place their shop on a map in Settings (find the address, use the phone's location, or tap and drag the pin). The shop page then shows the map with Google Maps, Waze and Yandex Maps directions.

- Map tiles: [OpenFreeMap](https://openfreemap.org) (OpenStreetMap data, free, no key).
- "Find address on map": OpenStreetMap's [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), called from the server once per button press, cached, at most one request a second. Fine for owner setup; don't use it for customer search or autocomplete.
- MapLibre's worker file is copied to `public/` by `scripts/copy-map-worker.mjs` before `dev` and `build`.

## Not done yet

- **Real SMS**: `src/lib/sms.ts` has a console provider and a generic HTTP one. Add an adapter for the chosen AZ provider.
- **Real deposits**: `src/lib/payments.ts` uses a test payment page. Add Epoint.az (or another provider) with a webhook that marks the deposit paid.
- SMS reminders before a booking, reviews, and the monthly subscription for shops.
