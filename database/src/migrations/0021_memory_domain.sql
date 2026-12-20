-- Unified memory domain fields. Existing rows stay readable.
-- Candidates remain in memory_candidates. Saved memories gain precision, lifecycle, and relations.

ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "date_precision" varchar(20) NOT NULL DEFAULT 'day';
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'saved';
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "emotion" varchar(40);
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "place_name" varchar(120);
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "confidence" integer;
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "archived_at" timestamp;
ALTER TABLE "memories" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp;

ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "sort_order" integer NOT NULL DEFAULT 0;
ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "is_cover" boolean NOT NULL DEFAULT false;

UPDATE "memories"
SET "date_precision" = COALESCE(NULLIF("metadata"->>'datePrecision', ''), 'day')
WHERE "date_precision" = 'day'
  AND COALESCE("metadata"->>'datePrecision', '') <> '';

UPDATE "memories"
SET "emotion" = NULLIF("metadata"->>'emotion', '')
WHERE "emotion" IS NULL AND COALESCE("metadata"->>'emotion', '') <> '';

UPDATE "memories"
SET "place_name" = NULLIF("metadata"->>'place', '')
WHERE "place_name" IS NULL AND COALESCE("metadata"->>'place', '') <> '';

UPDATE "memories"
SET "confidence" = ("metadata"->>'confidence')::integer
WHERE "source" = 'AI'
  AND "confidence" IS NULL
  AND COALESCE("metadata"->>'confidence', '') ~ '^[0-9]+$'
  AND ("metadata"->>'confidence')::integer BETWEEN 0 AND 100;

UPDATE "memories"
SET "archived_at" = "updated_at",
    "status" = 'archived'
WHERE "archived_at" IS NULL
  AND "metadata"->>'archived' = 'true';

CREATE INDEX IF NOT EXISTS "memories_status_idx" ON "memories" ("status");
CREATE INDEX IF NOT EXISTS "memories_deleted_at_idx" ON "memories" ("deleted_at");

CREATE TABLE IF NOT EXISTS "memory_people" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "memory_id" uuid NOT NULL REFERENCES "memories" ("id") ON DELETE CASCADE,
  "user_id" uuid REFERENCES "users" ("id") ON DELETE SET NULL,
  "display_name" varchar(80) NOT NULL,
  "origin" varchar(20) NOT NULL DEFAULT 'user',
  "verified" boolean NOT NULL DEFAULT false,
  "created_at" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "memory_people_memory_name_idx" ON "memory_people" ("memory_id", "display_name");
CREATE INDEX IF NOT EXISTS "memory_people_memory_idx" ON "memory_people" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_people_user_idx" ON "memory_people" ("user_id");

CREATE TABLE IF NOT EXISTS "tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar(40) NOT NULL,
  "normalized_name" varchar(40) NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "tags_normalized_name_idx" ON "tags" ("normalized_name");

CREATE TABLE IF NOT EXISTS "memory_tags" (
  "memory_id" uuid NOT NULL REFERENCES "memories" ("id") ON DELETE CASCADE,
  "tag_id" uuid NOT NULL REFERENCES "tags" ("id") ON DELETE CASCADE,
  "origin" varchar(20) NOT NULL DEFAULT 'user',
  "created_at" timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "memory_tags_memory_tag_idx" ON "memory_tags" ("memory_id", "tag_id");
CREATE INDEX IF NOT EXISTS "memory_tags_memory_idx" ON "memory_tags" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_tags_tag_idx" ON "memory_tags" ("tag_id");
