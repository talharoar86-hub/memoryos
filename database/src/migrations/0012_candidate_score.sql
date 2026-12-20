-- Migration: 0012_candidate_score
-- Adds a composite ranking score column to memory_candidates so that
-- candidates can be sorted by quality before the user reviews them.

ALTER TABLE "memory_candidates" ADD COLUMN IF NOT EXISTS "score" integer NOT NULL DEFAULT 0;
