-- Migration: 0010_wrapped_source_import
-- Collection-specific Wrapped: every Wrapped belongs to exactly ONE import
-- collection. One import may have MANY Wrappeds (NOT unique).
ALTER TABLE "wrapped" ADD COLUMN IF NOT EXISTS "source_import_id" uuid REFERENCES "chat_imports"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "wrapped" ADD COLUMN IF NOT EXISTS "title" varchar(255);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wrapped_source_import_idx" ON "wrapped" ("source_import_id");
