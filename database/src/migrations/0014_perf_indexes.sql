-- Query-backed indexes from the performance audit (accessible collections, home recent memories, On This Day import lookup).

CREATE INDEX IF NOT EXISTS "relationships_user1_idx" ON "relationships" ("user1_id");
CREATE INDEX IF NOT EXISTS "relationships_user2_idx" ON "relationships" ("user2_id");

CREATE INDEX IF NOT EXISTS "memories_relationship_updated_at_idx" ON "memories" ("relationship_id", "updated_at" DESC);

CREATE INDEX IF NOT EXISTS "chat_imports_relationship_idx" ON "chat_imports" ("relationship_id");
