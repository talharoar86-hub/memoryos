DROP INDEX IF EXISTS "memory_perspectives_memory_user_idx";
CREATE INDEX IF NOT EXISTS "memory_perspectives_memory_user_lookup_idx" ON "memory_perspectives" ("memory_id", "user_id");
