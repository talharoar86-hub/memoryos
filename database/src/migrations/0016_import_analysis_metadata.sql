ALTER TABLE "chat_imports" ADD COLUMN IF NOT EXISTS "analysis_metadata" jsonb DEFAULT '{}'::jsonb;
