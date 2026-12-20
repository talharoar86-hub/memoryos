-- Migration: 0007_chat_participant_identity
-- MemoryOS MVP 0: CHAT PARTICIPANT IDENTITY + NAME MAPPING
--
-- Separates imported chat participant identity from MemoryOS relationship
-- identity. Participant identity is scoped to a single import (one import =
-- one collection) and must NEVER be derived from or replaced by relationship
-- names.

-- Extend chat_participants with import-scoped identity fields.
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "original_name" varchar(255);
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "sender_key" varchar(255);
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "is_current_user" boolean NOT NULL DEFAULT false;
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "is_selected" boolean NOT NULL DEFAULT true;

-- Backfill: every pre-existing participant has a parsed display_name but no
-- original_name yet. original_name (the verbatim parsed name) = display_name,
-- and sender_key (normalized match key) = normalized_name.
-- displayName keeps its existing value (it is the resolved name at import time,
-- equal to the parsed name until the user overrides it).
UPDATE "chat_participants"
SET "original_name" = "display_name"
WHERE "original_name" IS NULL;

UPDATE "chat_participants"
SET "sender_key" = "normalized_name"
WHERE "sender_key" IS NULL;

-- original_name and sender_key are now populated for all rows; enforce NOT NULL.
ALTER TABLE "chat_participants" ALTER COLUMN "original_name" SET NOT NULL;
ALTER TABLE "chat_participants" ALTER COLUMN "sender_key" SET NOT NULL;

-- Index for fast lookup of a participant by its matchable sender key.
CREATE INDEX IF NOT EXISTS "chat_participants_import_sender_key_idx" ON "chat_participants" ("import_id", "sender_key");
CREATE INDEX IF NOT EXISTS "chat_participants_import_display_name_idx" ON "chat_participants" ("import_id", "display_name");

-- Immutable participant identity snapshot captured at story generation time
-- so future renames do not mutate already-generated content.
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "participant_snapshot" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "wrapped" ADD COLUMN IF NOT EXISTS "participant_snapshot" jsonb NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS "stories_source_import_idx" ON "stories" ("source_import_id");
