-- Migration: 0008_chat_participant_updated_at
-- Adds the updated_at column to chat_participants to match the schema
-- (database/src/schema/chat.ts). The identity PATCH endpoint updates
-- chat_participants and writes updated_at; without this column those
-- updates fail in Postgres. Behavior-neutral for existing rows (they
-- receive the default current timestamp).
ALTER TABLE "chat_participants" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;
