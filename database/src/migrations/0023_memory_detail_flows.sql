-- Lazy memory-detail flows: paginated evidence order, privacy-scoped shares, async exports.
-- Significance stays in memories.metadata. No coordinates are invented.

CREATE INDEX IF NOT EXISTS "memory_messages_memory_order_idx" ON "memory_messages" ("memory_id", "message_order");
CREATE INDEX IF NOT EXISTS "memory_media_memory_sort_idx" ON "memory_media" ("memory_id", "sort_order");
CREATE INDEX IF NOT EXISTS "memories_archived_at_idx" ON "memories" ("archived_at");

CREATE TABLE IF NOT EXISTS "memory_shares" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "created_by" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "visibility" varchar(20) NOT NULL,
  "token" varchar(128) NOT NULL,
  "selection" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "expires_at" timestamp,
  "revoked_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "memory_shares_token_idx" ON "memory_shares" ("token");
CREATE INDEX IF NOT EXISTS "memory_shares_memory_idx" ON "memory_shares" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_shares_created_by_idx" ON "memory_shares" ("created_by");

CREATE TABLE IF NOT EXISTS "memory_exports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tier" varchar(20) NOT NULL,
  "format" varchar(20) DEFAULT 'image' NOT NULL,
  "status" varchar(20) DEFAULT 'queued' NOT NULL,
  "progress" integer DEFAULT 0 NOT NULL,
  "error_code" varchar(80),
  "storage_key" varchar(512),
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "memory_exports_memory_idx" ON "memory_exports" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_exports_user_idx" ON "memory_exports" ("user_id");
CREATE INDEX IF NOT EXISTS "memory_exports_status_idx" ON "memory_exports" ("status");
