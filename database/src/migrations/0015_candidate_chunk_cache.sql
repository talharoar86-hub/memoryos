CREATE TABLE IF NOT EXISTS "candidate_chunk_cache" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "import_id" uuid NOT NULL REFERENCES "chat_imports"("id") ON DELETE CASCADE,
  "chunk_key" varchar(64) NOT NULL,
  "payload" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "candidate_chunk_cache_key_idx" ON "candidate_chunk_cache" ("chunk_key");
CREATE INDEX IF NOT EXISTS "candidate_chunk_cache_import_idx" ON "candidate_chunk_cache" ("import_id");
