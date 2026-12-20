-- Story Editor: drafts, version lineage, chapter hero, ending, and style.
-- Additive and idempotent. Source memories are not modified.

ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "subtitle" text;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "style" varchar(20) DEFAULT 'personal' NOT NULL;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "length" varchar(20) DEFAULT 'medium' NOT NULL;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "narrative_perspective" varchar(20) DEFAULT 'neutral' NOT NULL;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "ending" jsonb DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "publication" varchar(20) DEFAULT 'CURRENT' NOT NULL;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "lineage_id" uuid;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "based_on_id" uuid;
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "cover_media_id" varchar(128);
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "cover_storage_key" varchar(512);
ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "archived_at" timestamp;

ALTER TABLE "stories" ADD COLUMN IF NOT EXISTS "updated_at" timestamp;
UPDATE "stories" SET "updated_at" = "created_at" WHERE "updated_at" IS NULL;
ALTER TABLE "stories" ALTER COLUMN "updated_at" SET DEFAULT now();
ALTER TABLE "stories" ALTER COLUMN "updated_at" SET NOT NULL;

ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "hero_media_id" varchar(128);
ALTER TABLE "chapters" ADD COLUMN IF NOT EXISTS "hero_kind" varchar(20) DEFAULT 'photo' NOT NULL;

-- Group existing versions the same way the story home already groups them.
WITH grouped AS (
  SELECT id,
    first_value(id) OVER (
      PARTITION BY relationship_id, source_import_id
      ORDER BY created_at ASC, id ASC
    ) AS lineage
  FROM stories
  WHERE source_import_id IS NOT NULL
)
UPDATE stories AS s
SET lineage_id = grouped.lineage
FROM grouped
WHERE s.id = grouped.id AND s.lineage_id IS NULL;

WITH grouped AS (
  SELECT id,
    first_value(id) OVER (
      PARTITION BY relationship_id
      ORDER BY created_at ASC, id ASC
    ) AS lineage
  FROM stories
  WHERE source_import_id IS NULL
)
UPDATE stories AS s
SET lineage_id = grouped.lineage
FROM grouped
WHERE s.id = grouped.id AND s.lineage_id IS NULL;

UPDATE stories SET lineage_id = id WHERE lineage_id IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'stories_based_on_id_stories_id_fk'
  ) THEN
    ALTER TABLE "stories"
      ADD CONSTRAINT "stories_based_on_id_stories_id_fk"
      FOREIGN KEY ("based_on_id") REFERENCES "stories"("id") ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "stories_lineage_idx" ON "stories" ("lineage_id");
CREATE INDEX IF NOT EXISTS "stories_publication_idx" ON "stories" ("relationship_id", "publication");
CREATE UNIQUE INDEX IF NOT EXISTS "stories_one_draft_per_lineage"
  ON "stories" ("lineage_id") WHERE "publication" = 'DRAFT';
CREATE INDEX IF NOT EXISTS "chapters_story_order_idx" ON "chapters" ("story_id", "order_index");
