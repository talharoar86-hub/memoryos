-- Migration: 0011_chat_media_media_messages
-- Adds the chat_media table (source-of-truth for imported WhatsApp media),
-- the memory_messages join table (many-to-many memory ↔ chat_message),
-- and the chat_media_id FK on memory_media so memories can reference
-- original imported media without duplicating files.

-- ── chat_media: source-of-truth for imported WhatsApp media ──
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

-- ── memory_messages: many-to-many join between memories and chat_messages ──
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

-- ── memory_media: add chat_media_id FK ──
ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "chat_media_id" uuid REFERENCES "chat_media"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "memory_media_chat_media_idx" ON "memory_media" ("chat_media_id");

-- ── chat_messages: add index on import_id + sent_at for chronological queries ──
CREATE INDEX IF NOT EXISTS "chat_messages_import_sent_at_idx" ON "chat_messages" ("import_id", "sent_at");
