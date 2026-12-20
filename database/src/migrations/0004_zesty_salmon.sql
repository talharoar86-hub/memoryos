-- Migration: 0004_zesty_salmon
-- Add user_id column to stories table

ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "stories_user_idx" ON "stories" ("user_id");
