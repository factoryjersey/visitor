ALTER TABLE "subscribers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "do_activities" ENABLE ROW LEVEL SECURITY;
-- Applied by hand on 30 December 2026; running it again changes nothing.
-- Rollback, by hand: ALTER TABLE "subscribers" DISABLE ROW LEVEL SECURITY; ALTER TABLE "do_activities" DISABLE ROW LEVEL SECURITY;
