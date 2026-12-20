-- Migration: 0002_vibrant_aurora
-- Extend Studio module with themes, templates, creations, and generation jobs

-- Extend studio_themes
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "preview_url" varchar(512);
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "typography" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "colors" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "spacing" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "effects" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "border_radius" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "animation" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "config" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
ALTER TABLE "studio_themes" ADD COLUMN IF NOT EXISTS "updated_at" timestamp NOT NULL DEFAULT now();

-- Rename tokens to config for backward compatibility (data migration handled in app)
ALTER TABLE "studio_themes" RENAME COLUMN "tokens" TO "config_legacy";

-- Extend studio_templates
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "slug" varchar(255) UNIQUE;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "description" text;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "type" varchar(50) NOT NULL DEFAULT 'MINIMAL';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "thumbnail_url" varchar(512);
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "preview_url" varchar(512);
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "theme_id" varchar(100) REFERENCES "studio_themes"(id);
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "schema_version" integer NOT NULL DEFAULT 1;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "template_definition" jsonb NOT NULL DEFAULT '{}';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "required_fields" jsonb NOT NULL DEFAULT '[]';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "optional_fields" jsonb NOT NULL DEFAULT '[]';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "source_types" jsonb NOT NULL DEFAULT '[]';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "is_premium" boolean NOT NULL DEFAULT false;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "price" integer;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "currency" varchar(3) NOT NULL DEFAULT 'USD';
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "discount_percent" integer NOT NULL DEFAULT 0;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "final_price" integer;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "is_new" boolean NOT NULL DEFAULT false;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "is_popular" boolean NOT NULL DEFAULT false;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "is_active" boolean NOT NULL DEFAULT true;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "sort_order" integer NOT NULL DEFAULT 0;
ALTER TABLE "studio_templates" ADD COLUMN IF NOT EXISTS "updated_at" timestamp NOT NULL DEFAULT now();

-- Backfill existing templates
UPDATE "studio_templates" SET "type" = 'POSTER' WHERE "category" = 'POSTER';
UPDATE "studio_templates" SET "type" = 'CARD' WHERE "category" = 'CARD';

-- Create studio_creations
CREATE TABLE IF NOT EXISTS "studio_creations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE,
  "relationship_id" uuid REFERENCES "relationships"(id) ON DELETE CASCADE,
  "template_id" varchar(100) NOT NULL REFERENCES "studio_templates"(id) ON DELETE RESTRICT,
  "theme_id" varchar(100) REFERENCES "studio_themes"(id) ON DELETE RESTRICT,
  "source_type" varchar(50) NOT NULL,
  "source_id" varchar(100) NOT NULL,
  "input_snapshot" jsonb NOT NULL DEFAULT '{}',
  "output_type" varchar(50) NOT NULL DEFAULT 'IMAGE',
  "status" varchar(50) NOT NULL DEFAULT 'QUEUED',
  "output_url" varchar(512),
  "thumbnail_url" varchar(512),
  "metadata" jsonb NOT NULL DEFAULT '{}',
  "error_code" varchar(100),
  "error_message" text,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "studio_creations_user_idx" ON "studio_creations" ("user_id");
CREATE INDEX IF NOT EXISTS "studio_creations_relationship_idx" ON "studio_creations" ("relationship_id");
CREATE INDEX IF NOT EXISTS "studio_creations_status_idx" ON "studio_creations" ("status");
CREATE INDEX IF NOT EXISTS "studio_creations_created_at_idx" ON "studio_creations" ("created_at");

-- Create studio_generation_jobs
CREATE TABLE IF NOT EXISTS "studio_generation_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "creation_id" uuid NOT NULL REFERENCES "studio_creations"(id) ON DELETE CASCADE,
  "status" varchar(50) NOT NULL DEFAULT 'QUEUED',
  "provider" varchar(100),
  "payload" jsonb NOT NULL DEFAULT '{}',
  "result" jsonb,
  "error_code" varchar(100),
  "error_message" text,
  "started_at" timestamp,
  "completed_at" timestamp,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "studio_generation_jobs_creation_idx" ON "studio_generation_jobs" ("creation_id");
CREATE INDEX IF NOT EXISTS "studio_generation_jobs_status_idx" ON "studio_generation_jobs" ("status");

-- Indexes for studio_themes
CREATE INDEX IF NOT EXISTS "studio_themes_active_idx" ON "studio_themes" ("is_active");

-- Indexes for studio_templates
CREATE INDEX IF NOT EXISTS "studio_templates_category_idx" ON "studio_templates" ("category");
CREATE INDEX IF NOT EXISTS "studio_templates_active_idx" ON "studio_templates" ("is_active");
CREATE INDEX IF NOT EXISTS "studio_templates_premium_idx" ON "studio_templates" ("is_premium");
CREATE INDEX IF NOT EXISTS "studio_templates_type_idx" ON "studio_templates" ("type");
