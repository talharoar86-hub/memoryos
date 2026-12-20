-- Migration: 0019_settings_foundation.sql
-- Add user profile bio and extensible preferences JSONB
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "preferences" jsonb DEFAULT '{"theme":"system","dateFormat":"MMM D, YYYY","emailWeeklyDigest":true,"emailActivity":true,"inAppNotifications":true,"defaultMemoryVisibility":"SHARED","aiTone":"warm","autoSuggestMemories":true}'::jsonb NOT NULL;
--> statement-breakpoint

-- Add collection description, cover photo, extensible settings JSONB, and updated_at
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "description" text;
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "cover_image_url" varchar(512);
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "settings" jsonb DEFAULT '{"defaultVisibility":"SHARED","allowMemberInvites":false,"allowMemberStoryContributions":true,"allowMemberMediaUploads":true,"aiDirectives":{}}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "relationships" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now() NOT NULL;

