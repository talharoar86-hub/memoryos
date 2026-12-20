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
