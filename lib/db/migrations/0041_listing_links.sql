CREATE TABLE IF NOT EXISTS "listing_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"listings" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"opened_at" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_links_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "listing_changes" ALTER COLUMN "business_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "listing_links" ENABLE ROW LEVEL SECURITY;
-- Rollback, by hand: DELETE FROM "listing_changes" WHERE "business_id" IS NULL; ALTER TABLE "listing_changes" ALTER COLUMN "business_id" SET NOT NULL; DROP TABLE "listing_links";
