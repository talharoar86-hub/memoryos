-- Collaboration experience: members, invites, perspectives, activity, notifications, questions, user-added media

CREATE TABLE IF NOT EXISTS "collection_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "collection_id" uuid NOT NULL REFERENCES "relationships"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" varchar(50) DEFAULT 'MEMBER' NOT NULL,
  "status" varchar(50) DEFAULT 'INVITED' NOT NULL,
  "display_name" varchar(255),
  "avatar_url" varchar(512),
  "permissions" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "joined_at" timestamp DEFAULT now() NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "collection_members_collection_idx" ON "collection_members" ("collection_id");
CREATE INDEX IF NOT EXISTS "collection_members_user_idx" ON "collection_members" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "collection_members_collection_user_idx" ON "collection_members" ("collection_id", "user_id");

CREATE TABLE IF NOT EXISTS "collection_invites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "collection_id" uuid NOT NULL REFERENCES "relationships"("id") ON DELETE CASCADE,
  "inviter_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token" varchar(128) NOT NULL,
  "status" varchar(50) DEFAULT 'PENDING' NOT NULL,
  "expires_at" timestamp NOT NULL,
  "accepted_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "accepted_at" timestamp,
  "revoked_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "collection_invites_token_idx" ON "collection_invites" ("token");
CREATE INDEX IF NOT EXISTS "collection_invites_collection_idx" ON "collection_invites" ("collection_id");
CREATE INDEX IF NOT EXISTS "collection_invites_status_idx" ON "collection_invites" ("status");

CREATE TABLE IF NOT EXISTS "memory_perspectives" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "body" text NOT NULL,
  "visibility" varchar(50) DEFAULT 'SHARED' NOT NULL,
  "status" varchar(50) DEFAULT 'ACTIVE' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "memory_perspectives_memory_idx" ON "memory_perspectives" ("memory_id");
CREATE INDEX IF NOT EXISTS "memory_perspectives_user_idx" ON "memory_perspectives" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "memory_perspectives_memory_user_idx" ON "memory_perspectives" ("memory_id", "user_id");

CREATE TABLE IF NOT EXISTS "activity_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "collection_id" uuid NOT NULL REFERENCES "relationships"("id") ON DELETE CASCADE,
  "actor_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "event_type" varchar(80) NOT NULL,
  "entity_type" varchar(80) NOT NULL,
  "entity_id" uuid,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "activity_events_collection_idx" ON "activity_events" ("collection_id");
CREATE INDEX IF NOT EXISTS "activity_events_actor_idx" ON "activity_events" ("actor_user_id");
CREATE INDEX IF NOT EXISTS "activity_events_created_idx" ON "activity_events" ("created_at");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "recipient_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "type" varchar(80) NOT NULL,
  "entity_type" varchar(80) NOT NULL,
  "entity_id" uuid,
  "collection_id" uuid REFERENCES "relationships"("id") ON DELETE CASCADE,
  "read_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "notifications_recipient_idx" ON "notifications" ("recipient_user_id");
CREATE INDEX IF NOT EXISTS "notifications_read_idx" ON "notifications" ("read_at");
CREATE INDEX IF NOT EXISTS "notifications_created_idx" ON "notifications" ("created_at");

CREATE TABLE IF NOT EXISTS "memory_questions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "prompt" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "expires_at" timestamp
);
CREATE INDEX IF NOT EXISTS "memory_questions_memory_idx" ON "memory_questions" ("memory_id");

CREATE TABLE IF NOT EXISTS "memory_question_answers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "question_id" uuid NOT NULL REFERENCES "memory_questions"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "answer" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "memory_question_answers_question_idx" ON "memory_question_answers" ("question_id");
CREATE INDEX IF NOT EXISTS "memory_question_answers_user_idx" ON "memory_question_answers" ("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "memory_question_answers_question_user_idx" ON "memory_question_answers" ("question_id", "user_id");

CREATE TABLE IF NOT EXISTS "user_added_media" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "memory_id" uuid NOT NULL REFERENCES "memories"("id") ON DELETE CASCADE,
  "collection_id" uuid REFERENCES "relationships"("id") ON DELETE SET NULL,
  "added_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "perspective_id" uuid REFERENCES "memory_perspectives"("id") ON DELETE SET NULL,
  "storage_key" varchar(512) NOT NULL,
  "url" varchar(1024) NOT NULL,
  "mime_type" varchar(100) NOT NULL,
  "category" varchar(50),
  "size_bytes" integer,
  "source" varchar(50) DEFAULT 'USER_ADDED' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "user_added_media_memory_idx" ON "user_added_media" ("memory_id");
CREATE INDEX IF NOT EXISTS "user_added_media_collection_idx" ON "user_added_media" ("collection_id");

ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "source" varchar(50);
ALTER TABLE "memory_media" ADD COLUMN IF NOT EXISTS "added_by_user_id" uuid;
INSERT INTO "collection_members" ("collection_id", "user_id", "role", "status", "display_name")
SELECT r.id, r.user1_id, 'OWNER', 'ACTIVE', COALESCE(u.name, split_part(u.email, '@', 1))
FROM "relationships" r
JOIN "users" u ON u.id = r.user1_id
WHERE NOT EXISTS (
  SELECT 1 FROM "collection_members" m WHERE m.collection_id = r.id AND m.user_id = r.user1_id
);

INSERT INTO "collection_members" ("collection_id", "user_id", "role", "status", "display_name")
SELECT r.id, r.user2_id, 'MEMBER', 'ACTIVE', COALESCE(u.name, split_part(u.email, '@', 1))
FROM "relationships" r
JOIN "users" u ON u.id = r.user2_id
WHERE r.user2_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "collection_members" m WHERE m.collection_id = r.id AND m.user_id = r.user2_id
  );

