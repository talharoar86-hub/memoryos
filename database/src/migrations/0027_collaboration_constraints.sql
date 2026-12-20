-- Forward-only constraints for collaboration roles, story versions, and persisted mentions.
-- Do not edit 0026. Databases that already applied 0026 should apply this file next.
-- Backup the database before applying. There is no down migration: dropping these
-- constraints would not restore MEMBER or ADMIN roles, and deleting story_versions
-- rows to force uniqueness would discard history.
-- Recovery: restore the backup. If story_versions_story_version_idx fails, inspect
-- duplicate (story_id, version) rows and resolve them from the backup before retrying.
-- If a role check fails, inspect distinct roles. This file only rewrites ADMIN to
-- EDITOR and MEMBER to CONTRIBUTOR. Any other value is left unchanged and will
-- stop the migration.

UPDATE "collection_members" SET "role" = 'EDITOR' WHERE "role" = 'ADMIN';
UPDATE "collection_members" SET "role" = 'CONTRIBUTOR' WHERE "role" = 'MEMBER';
UPDATE "collection_invites" SET "role" = 'EDITOR' WHERE "role" = 'ADMIN';
UPDATE "collection_invites" SET "role" = 'CONTRIBUTOR' WHERE "role" = 'MEMBER';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collection_members_role_check') THEN
    ALTER TABLE "collection_members"
      ADD CONSTRAINT "collection_members_role_check"
      CHECK ("role" IN ('OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collection_invites_role_check') THEN
    ALTER TABLE "collection_invites"
      ADD CONSTRAINT "collection_invites_role_check"
      CHECK ("role" IN ('OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "story_versions_story_version_idx" ON "story_versions" ("story_id", "version");

ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "mention_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL;
