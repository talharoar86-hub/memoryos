-- Migration: 0006_story_source_import
-- Add source_import_id to stories for collection-aware story provenance.

ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "source_import_id" uuid REFERENCES "chat_imports" ("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "stories_source_import_idx" ON "stories" ("source_import_id");
