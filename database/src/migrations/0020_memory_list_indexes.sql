-- Keyset pagination for memory libraries (newest/oldest by date, per owner and per collection).

CREATE INDEX IF NOT EXISTS "memories_owner_date_idx" ON "memories" ("owner_id", "date", "id");
CREATE INDEX IF NOT EXISTS "memories_relationship_date_idx" ON "memories" ("relationship_id", "date", "id");
CREATE INDEX IF NOT EXISTS "memories_relationship_created_idx" ON "memories" ("relationship_id", "created_at", "id");
