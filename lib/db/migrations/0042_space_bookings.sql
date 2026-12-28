CREATE TABLE IF NOT EXISTS "space_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_kind" text NOT NULL,
	"listing_id" uuid NOT NULL,
	"listing_name" text NOT NULL,
	"listing_path" text NOT NULL,
	"link_hash" text,
	"business" text NOT NULL,
	"contact_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"space" text NOT NULL,
	"plan" text NOT NULL,
	"editions" text[] NOT NULL,
	"upgrade_seasons" integer DEFAULT 0 NOT NULL,
	"season_pence" integer NOT NULL,
	"upgrade_season_pence" integer DEFAULT 0 NOT NULL,
	"total_pence" integer NOT NULL,
	"note" text,
	"raised_at" timestamp with time zone,
	"contract" text,
	"factoryos_url" text,
	"problem" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "space_bookings_listing" ON "space_bookings" USING btree ("listing_id","created_at");--> statement-breakpoint
ALTER TABLE "space_bookings" ENABLE ROW LEVEL SECURITY;
-- Rollback, by hand: DROP TABLE "space_bookings";
