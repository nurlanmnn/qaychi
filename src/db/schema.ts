import {
  pgTable,
  pgEnum,
  serial,
  integer,
  text,
  boolean,
  timestamp,
  primaryKey,
  index,
  uniqueIndex,
  doublePrecision,
} from "drizzle-orm/pg-core";

/** How a shop treats customers it has flagged for a no-show. */
export const depositModeEnum = pgEnum("deposit_mode", [
  "off", // flagged customers book like everyone else
  "fixed", // fixed amount in qəpik
  "percent", // percent of the service price
  "full", // full price upfront
]);

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "pending_payment", // waiting for deposit, slot held for a short time
  "booked",
  "completed",
  "cancelled",
  "no_show",
]);

export const shops = pgTable(
  "shops",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    city: text("city").notNull(), // region slug from src/lib/regions.ts
    address: text("address").notNull().default(""),
    // Map pin set by the owner; both null until they place it.
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    phone: text("phone").notNull().default(""), // public contact, +994...
    description: text("description").notNull().default(""),
    ownerPhone: text("owner_phone").notNull(), // E.164, the login of the owner
    depositMode: depositModeEnum("deposit_mode").notNull().default("off"),
    depositValue: integer("deposit_value").notNull().default(0), // qəpik or percent
    slotStepMin: integer("slot_step_min").notNull().default(15),
    // Home visits: a barber goes to the customer's address for an extra fee.
    homeVisits: boolean("home_visits").notNull().default(false),
    homeVisitFee: integer("home_visit_fee").notNull().default(0), // qəpik, added to the service price
    homeVisitTravelMin: integer("home_visit_travel_min").notNull().default(30), // blocked before and after each visit
    homeVisitArea: text("home_visit_area").notNull().default(""), // where they go, shown to customers
    // Cover photo (storage key like work photos), separate from the work examples.
    coverPath: text("cover_path"),
    coverWidth: integer("cover_width"),
    coverHeight: integer("cover_height"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("shops_slug_idx").on(t.slug), index("shops_owner_idx").on(t.ownerPhone), index("shops_city_idx").on(t.city)],
);

export const barbers = pgTable(
  "barbers",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"), // optional: lets the barber log in and see their schedule
    active: boolean("active").notNull().default(true),
    homeVisits: boolean("home_visits").notNull().default(true), // takes home visits when the shop offers them
  },
  (t) => [index("barbers_shop_idx").on(t.shopId), index("barbers_phone_idx").on(t.phone)],
);

export const services = pgTable(
  "services",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    durationMin: integer("duration_min").notNull(),
    price: integer("price").notNull(), // qəpik (1 AZN = 100 qəpik)
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("services_shop_idx").on(t.shopId)],
);

/** Opening hours per weekday (0 = Monday … 6 = Sunday), minutes from midnight, Baku time. */
export const workingHours = pgTable(
  "working_hours",
  {
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    openMin: integer("open_min").notNull(),
    closeMin: integer("close_min").notNull(),
    closed: boolean("closed").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.weekday] })],
);

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    barberId: integer("barber_id").notNull().references(() => barbers.id, { onDelete: "cascade" }),
    serviceId: integer("service_id").notNull().references(() => services.id, { onDelete: "restrict" }),
    customerPhone: text("customer_phone").notNull(),
    customerName: text("customer_name").notNull().default(""),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    price: integer("price").notNull(), // qəpik, service price copied at booking time
    atHome: boolean("at_home").notNull().default(false),
    homeAddress: text("home_address").notNull().default(""),
    homeVisitFee: integer("home_visit_fee").notNull().default(0), // qəpik, copied at booking time
    status: appointmentStatusEnum("status").notNull().default("booked"),
    depositAmount: integer("deposit_amount").notNull().default(0),
    depositPaidAt: timestamp("deposit_paid_at", { withTimezone: true }),
    paymentRef: text("payment_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("appt_barber_time_idx").on(t.barberId, t.startsAt),
    index("appt_shop_time_idx").on(t.shopId, t.startsAt),
    index("appt_customer_idx").on(t.customerPhone),
  ],
);

/** No-show flags. A flag belongs to one shop: only that shop asks the customer for a deposit. */
export const customerFlags = pgTable(
  "customer_flags",
  {
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
    noShows: integer("no_shows").notNull().default(0),
    flagged: boolean("flagged").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.phone] })],
);

/**
 * Pictures of finished haircuts. barberId null means the shop posted it for
 * the shop as a whole. `path` is the storage key without
 * extension: `{path}.jpg` is the full picture, `{path}-s.jpg` the thumbnail.
 */
export const workPhotos = pgTable(
  "work_photos",
  {
    id: serial("id").primaryKey(),
    shopId: integer("shop_id").notNull().references(() => shops.id, { onDelete: "cascade" }),
    barberId: integer("barber_id").references(() => barbers.id, { onDelete: "cascade" }),
    path: text("path").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("work_photos_shop_idx").on(t.shopId, t.createdAt), index("work_photos_barber_idx").on(t.barberId)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("otp_phone_idx").on(t.phone, t.createdAt)],
);

export type Shop = typeof shops.$inferSelect;
export type Barber = typeof barbers.$inferSelect;
export type Service = typeof services.$inferSelect;
export type WorkingHour = typeof workingHours.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type WorkPhoto = typeof workPhotos.$inferSelect;
export type DepositMode = (typeof depositModeEnum.enumValues)[number];
