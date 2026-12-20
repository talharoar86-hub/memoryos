-- Migration: 0005_memory_collections
-- Add source_import_id and is_favorite to memories for import-based collections and favorites.

ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "source_import_id" uuid REFERENCES "chat_imports" ("id") ON DELETE SET NULL;

ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "is_favorite" boolean NOT NULL DEFAULT false;

-- Backfill source_import_id from existing provenance stored in metadata.importId.
-- metadata may be a jsonb object or a double-encoded jsonb string, so unwrap defensively.
UPDATE "memories"
SET "source_import_id" = (
  COALESCE("metadata" ->> 'importId', ("metadata" #>> '{}')::jsonb ->> 'importId')
)::uuid
WHERE "source_import_id" IS NULL
  AND COALESCE("metadata" ->> 'importId', ("metadata" #>> '{}')::jsonb ->> 'importId') IS NOT NULL
  AND COALESCE("metadata" ->> 'importId', ("metadata" #>> '{}')::jsonb ->> 'importId') <> '';

-- Backfill is_favorite from existing provenance stored in metadata.favorite.
UPDATE "memories"
SET "is_favorite" = true
WHERE "is_favorite" = false
  AND COALESCE("metadata" ->> 'favorite', ("metadata" #>> '{}')::jsonb ->> 'favorite') = 'true';

CREATE INDEX IF NOT EXISTS "memories_owner_idx" ON "memories" ("owner_id");
CREATE INDEX IF NOT EXISTS "memories_source_import_idx" ON "memories" ("source_import_id");
CREATE INDEX IF NOT EXISTS "memories_favorite_idx" ON "memories" ("owner_id", "is_favorite");
