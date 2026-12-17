/**
 * Loads (or with --remove, deletes) the demo data in DATABASE_URL.
 *   DATABASE_URL=… npm run db:demo
 *   DATABASE_URL=… npm run db:demo -- --remove
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL first");
const remove = process.argv.includes("--remove");
const file = path.join(path.dirname(new URL(import.meta.url).pathname), remove ? "remove.sql" : "seed.sql");

const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
await sql.unsafe(readFileSync(file, "utf8")).simple();
if (!remove) {
  const [r] = await sql`select
    (select count(*) from shops where id between 900000 and 900999)::int as shops,
    (select count(*) from barbers where shop_id between 900000 and 900999)::int as barbers,
    (select count(distinct customer_phone) from appointments where shop_id between 900000 and 900999)::int as customers,
    (select count(*) from appointments where shop_id between 900000 and 900999)::int as bookings`;
  console.log(`Demo data loaded: ${r.shops} shops, ${r.barbers} barbers, ${r.customers} customers, ${r.bookings} bookings`);
} else console.log("Demo data removed");
await sql.end();
