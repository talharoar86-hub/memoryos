-- Migration: 0009_processing_job_timestamps
-- Add started_at and completed_at to processing_jobs for job lifecycle tracking

ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "started_at" timestamp;
ALTER TABLE "processing_jobs" ADD COLUMN IF NOT EXISTS "completed_at" timestamp;
