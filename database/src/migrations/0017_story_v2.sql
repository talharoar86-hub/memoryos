-- Story V2: deep narrative, traceability, status & versioning.
-- Idempotent (safe to re-run). No data destruction — existing stories/chapters preserved.

-- Chapters gain long-form narrative + short intro summary + real source traceability.
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "summary" text;
--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "narrative" text;
--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "media_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "perspective_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint

-- Stories gain honest generation status, version lineage, and generation metadata
-- (source memory ids, counts, provider/prompt version) for traceability & regeneration.
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "status" varchar(50) DEFAULT 'READY' NOT NULL;
--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "version" integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "generation_metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint

-- Backfill: legacy chapter narrative from existing description so old stories still read.
UPDATE "chapters" SET "narrative" = "description" WHERE "narrative" IS NULL AND "description" IS NOT NULL;
