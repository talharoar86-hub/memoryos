-- Forward-only reconciliation for databases that already recorded a migration newer than these files.
-- Drizzle applies a journal entry only when its timestamp is greater than the last recorded migration,
-- so inserting the historical files into the journal does not replay them on those databases.
-- Empty databases apply the historical files in journal order, then apply this idempotent copy.
-- Statements use IF NOT EXISTS or equivalent guards. No destructive statements are included.
--> statement-breakpoint
-- Migration: 0003_nifty_wallow
-- Add chat import, memory candidates, and wrapped tables

-- Create chat_imports
CREATE TABLE IF NOT EXISTS "chat_imports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE,
  "relationship_id" uuid NOT NULL REFERENCES "relationships"(id) ON DELETE CASCADE,
  "original_filename" varchar(255) NOT NULL,
  "file_type" varchar(50) NOT NULL,
  "file_size" integer NOT NULL,
  "storage_key" varchar(512),
  "status" varchar(50) NOT NULL,
  "message_count" integer DEFAULT 0,
  "participant_count" integer DEFAULT 0,
  "started_at" timestamp,
  "completed_at" timestamp,
  "error_code" varchar(100),
  "error_message" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create chat_participants
CREATE TABLE IF NOT EXISTS "chat_participants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "import_id" uuid NOT NULL REFERENCES "chat_imports"(id) ON DELETE CASCADE,
  "display_name" varchar(255) NOT NULL,
  "normalized_name" varchar(255) NOT NULL,
  "message_count" integer DEFAULT 0,
  "first_message_at" timestamp,
  "last_message_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now()
);

-- Create chat_messages
CREATE TABLE IF NOT EXISTS "chat_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "import_id" uuid NOT NULL REFERENCES "chat_imports"(id) ON DELETE CASCADE,
  "participant_id" uuid REFERENCES "chat_participants"(id) ON DELETE SET NULL,
  "sender_name" varchar(255) NOT NULL,
  "message_text" text,
  "sent_at" timestamp NOT NULL,
  "message_type" varchar(50) NOT NULL,
  "media_reference" varchar(512),
  "reply_reference" varchar(512),
  "metadata" jsonb DEFAULT '{}',
  "created_at" timestamp NOT NULL DEFAULT now()
);

-- Create memory_candidates
CREATE TABLE IF NOT EXISTS "memory_candidates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "import_id" uuid NOT NULL REFERENCES "chat_imports"(id) ON DELETE CASCADE,
  "relationship_id" uuid NOT NULL REFERENCES "relationships"(id) ON DELETE CASCADE,
  "title" varchar(255) NOT NULL,
  "description" text,
  "event_date" timestamp,
  "location" jsonb,
  "quote" text,
  "type" varchar(100),
  "confidence" integer,
  "importance" integer,
  "source_message_ids" jsonb DEFAULT '[]' NOT NULL,
  "media_ids" jsonb DEFAULT '[]' NOT NULL,
  "ai_metadata" jsonb DEFAULT '{}',
  "status" varchar(50) NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create wrapped
CREATE TABLE IF NOT EXISTS "wrapped" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "relationship_id" uuid NOT NULL REFERENCES "relationships"(id) ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE,
  "status" varchar(50) NOT NULL,
  "analytics" jsonb DEFAULT '{}',
  "completed_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

-- Create wrapped_slides
CREATE TABLE IF NOT EXISTS "wrapped_slides" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "wrapped_id" uuid NOT NULL REFERENCES "wrapped"(id) ON DELETE CASCADE,
  "order_index" integer NOT NULL,
  "title" varchar(255) NOT NULL,
  "description" text,
  "image_url" varchar(512),
  "stats" jsonb DEFAULT '{}',
  "type" varchar(100) NOT NULL
);

-- Extend memories with source_message_ids
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "source_message_ids" jsonb DEFAULT '[]' NOT NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS "chat_imports_user_idx" ON "chat_imports" ("user_id");
CREATE INDEX IF NOT EXISTS "chat_imports_relationship_idx" ON "chat_imports" ("relationship_id");
CREATE INDEX IF NOT EXISTS "chat_messages_import_idx" ON "chat_messages" ("import_id");
CREATE INDEX IF NOT EXISTS "chat_messages_sent_at_idx" ON "chat_messages" ("sent_at");
CREATE INDEX IF NOT EXISTS "memory_candidates_relationship_idx" ON "memory_candidates" ("relationship_id");
CREATE INDEX IF NOT EXISTS "memory_candidates_status_idx" ON "memory_candidates" ("status");
CREATE INDEX IF NOT EXISTS "memories_relationship_idx" ON "memories" ("relationship_id");
CREATE INDEX IF NOT EXISTS "stories_relationship_idx" ON "stories" ("relationship_id");
CREATE INDEX IF NOT EXISTS "wrapped_relationship_idx" ON "wrapped" ("relationship_id");
--> statement-breakpoint
-- Migration: 0004_zesty_salmon
-- Add user_id column to stories table

ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "stories_user_idx" ON "stories" ("user_id");
--> statement-breakpoint
-- Migration: 0008_chat_participant_updated_at
-- Adds the updated_at column to chat_participants to match the schema
-- (database/src/schema/chat.ts). The identity PATCH endpoint updates
-- chat_participants and writes updated_at; without this column those
-- updates fail in Postgres. Behavior-neutral for existing rows (they
-- receive the default current timestamp).
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;
--> statement-breakpoint
-- Migration: 0009_processing_job_timestamps
-- Add started_at and completed_at to processing_jobs for job lifecycle tracking

ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "started_at" timestamp;
ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "completed_at" timestamp;
--> statement-breakpoint
-- Migration: 0011_chat_media_media_messages
-- Adds the chat_media table (source-of-truth for imported WhatsApp media),
-- the memory_messages join table (many-to-many memory â†” chat_message),
-- and the chat_media_id FK on memory_media so memories can reference
-- original imported media without duplicating files.

-- â”€â”€ chat_media: source-of-truth for imported WhatsApp media â”€â”€
CREATE TABLE IF NOT EXISTS "chat_media" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "import_id" uuid NOT NULL REFERENCES "chat_imports"("id") ON DELETE CASCADE,
  "message_id" uuid REFERENCES "chat_messages"("id") ON DELETE SET NULL,
  "original_filename" varchar(255) NOT NULL,
  "media_type" varchar(50) NOT NULL,
  "mime_type" varchar(100),
  "storage_reference" varchar(512),
  "size_bytes" integer,
  "processing_status" varchar(50) NOT NULL DEFAULT 'PROCESSED',
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "chat_media_import_idx" ON "chat_media" ("import_id");
CREATE INDEX IF NOT EXISTS "chat_media_message_idx" ON "chat_media" ("message_id");
CREATE INDEX IF NOT EXISTS "chat_media_import_type_idx" ON "chat_media" ("import_id", "media_type");

-- â”€â”€ memory_messages: many-to-many join between memories and chat_messages â”€â”€
CREATE TABLE IF NOT EXISTS "memory_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "message_id" uuid NOT NULL REFERENCES "chat_messages"("id") ON DELETE CASCADE,
  "message_order" integer NOT NULL,
  "excerpt" text,
  "created_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "memory_messages_memory_idx" ON "memory_messages" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_messages_message_idx" ON "memory_messages" ("message_id");
CREATE INDEX IF NOT EXISTS "memory_messages_memory_message_idx" ON "memory_messages" ("memory_id", "message_id");

-- â”€â”€ memory_media: add chat_media_id FK â”€â”€
ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "chat_media_id" uuid REFERENCES "chat_media"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "memory_media_chat_media_idx" ON "memory_media" ("chat_media_id");

-- â”€â”€ chat_messages: add index on import_id + sent_at for chronological queries â”€â”€
CREATE INDEX IF NOT EXISTS "chat_messages_import_sent_at_idx" ON "chat_messages" ("import_id", "sent_at");
--> statement-breakpoint
-- Migration: 0012_candidate_score
-- Adds a composite ranking score column to memory_candidates so that
-- candidates can be sorted by quality before the user reviews them.

ALTER TABLE "memory_candidates" ADD COLUMN IF NOT EXISTS "score" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "candidate_chunk_cache" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "import_id" uuid NOT NULL REFERENCES "chat_imports"("id") ON DELETE CASCADE,
  "chunk_key" varchar(64) NOT NULL,
  "payload" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "candidate_chunk_cache_key_idx" ON "candidate_chunk_cache" ("chunk_key");
CREATE INDEX IF NOT EXISTS "candidate_chunk_cache_import_idx" ON "candidate_chunk_cache" ("import_id");
--> statement-breakpoint
-- Story V2: deep narrative, traceability, status & versioning.
-- Idempotent (safe to re-run). No data destruction â€” existing stories/chapters preserved.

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
--> statement-breakpoint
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
--> statement-breakpoint
-- Migration: 0019_settings_foundation.sql
-- Add user profile bio and extensible preferences JSONB
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferences" jsonb DEFAULT '{"theme":"system","dateFormat":"MMM D, YYYY","emailWeeklyDigest":true,"emailActivity":true,"inAppNotifications":true,"defaultMemoryVisibility":"SHARED","aiTone":"warm","autoSuggestMemories":true}'::jsonb NOT NULL;
--> statement-breakpoint

-- Add collection description, cover photo, extensible settings JSONB, and updated_at
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "description" text;
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "cover_image_url" varchar(512);
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "settings" jsonb DEFAULT '{"defaultVisibility":"SHARED","allowMemberInvites":false,"allowMemberStoryContributions":true,"allowMemberMediaUploads":true,"aiDirectives":{}}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;
--> statement-breakpoint
-- Keyset pagination for memory libraries (newest/oldest by date, per owner and per collection).

CREATE INDEX IF NOT EXISTS "memories_owner_date_idx" ON "memories" ("owner_id", "date", "id");
CREATE INDEX IF NOT EXISTS "memories_relationship_date_idx" ON "memories" ("relationship_id", "date", "id");
CREATE INDEX IF NOT EXISTS "memories_relationship_created_idx" ON "memories" ("relationship_id", "created_at", "id");

