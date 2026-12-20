-- Migration: 0003_throbbing_forest
-- Add user ownership to processing_jobs

ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "user_id" uuid NOT NULL REFERENCES "users"(id) ON DELETE CASCADE;
ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "import_id" uuid REFERENCES "chat_imports"(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "processing_jobs_user_idx" ON "processing_jobs" ("user_id");
CREATE INDEX IF NOT EXISTS "processing_jobs_import_idx" ON "processing_jobs" ("import_id");
