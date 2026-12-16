CREATE TABLE "work_photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_id" integer NOT NULL,
	"barber_id" integer,
	"path" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_photos" ADD CONSTRAINT "work_photos_barber_id_barbers_id_fk" FOREIGN KEY ("barber_id") REFERENCES "public"."barbers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_photos_shop_idx" ON "work_photos" USING btree ("shop_id","created_at");--> statement-breakpoint
CREATE INDEX "work_photos_barber_idx" ON "work_photos" USING btree ("barber_id");--> statement-breakpoint
-- Same as 0001: the app reads this table directly, Supabase's public API sees nothing.
ALTER TABLE "work_photos" ENABLE ROW LEVEL SECURITY;
