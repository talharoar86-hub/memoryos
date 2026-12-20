-- Story Collaboration V1: story_contributions.
-- Distinct from memory_perspectives (Memory Collaboration). Additive & idempotent.
-- No historical data touched; no schema of existing tables modified.

CREATE TABLE IF NOT EXISTS "story_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "story_id" uuid NOT NULL REFERENCES "stories"("id") ON DELETE CASCADE,
  "chapter_id" uuid REFERENCES "chapters"("id") ON DELETE CASCADE,
  "collection_id" uuid NOT NULL REFERENCES "relationships"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" varchar(20) DEFAULT 'TEXT' NOT NULL,
  "content" text,
  "visibility" varchar(20) DEFAULT 'SHARED' NOT NULL,
  "status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
  "source_memory_id" uuid REFERENCES "memories"("id") ON DELETE SET NULL,
  "media_url" varchar(1024),
  "media_storage_key" varchar(512),
  "media_mime_type" varchar(100),
  "media_category" varchar(50),
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "story_contributions_story_idx" ON "story_contributions" ("story_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "story_contributions_chapter_idx" ON "story_contributions" ("chapter_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "story_contributions_user_idx" ON "story_contributions" ("user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "story_contributions_collection_idx" ON "story_contributions" ("collection_id");
