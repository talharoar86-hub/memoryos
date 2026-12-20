import { z } from 'zod';
import type { MemoryCandidateOutput, StoryChapterOutput, WrappedEditorialOutput, StoryPlanOutput, StoryChapterNarrativeOutput } from './index';

const CandidateItemSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  eventDate: z.coerce.date().nullable().optional(),
  location: z.string().nullable().optional(),
  quote: z.string().nullable().optional(),
  type: z.string().nullable().optional(),
  importance: z.number().int().min(0).max(100),
  confidence: z.number().int().min(0).max(100),
  sourceMessageIds: z.array(z.string()).default([]),
  relatedMessageIds: z.array(z.string()).optional(),
  startMessageId: z.string().optional().nullable(),
  endMessageId: z.string().optional().nullable(),
  mediaIds: z.array(z.string()).default([]).optional(),
  relatedMediaIds: z.array(z.string()).optional(),
  participantIds: z.array(z.string()).optional(),
});

export const MemoryAnalysisOutputSchema = z.object({
  summary: z.string().nullable().optional(),
  whyItMatters: z.string().nullable().optional(),
  importance: z.string().nullable().optional(),
  milestoneType: z.string().nullable().optional(),
  themes: z.array(z.string()).max(8).optional(),
  context: z.string().nullable().optional(),
  insights: z.array(z.object({ text: z.string() })).max(8).optional(),
  confidence: z.enum(['High confidence', 'Medium confidence', 'Needs review']).nullable().optional(),
});

export const MemoryCandidateOutputSchema = z.object({
  memories: z.array(CandidateItemSchema).default([]),
});

export const StoryChapterOutputSchema = z.object({
  chapters: z.array(z.object({
    title: z.string().min(1).max(255),
    description: z.string().nullable().optional(),
    summary: z.string().nullable().optional(),
    narrative: z.string().nullable().optional(),
    memoryIds: z.array(z.string()),
    orderIndex: z.number().int().nonnegative(),
  })).min(1),
});

// Stage 1: chapter plan (clustering + arc). No prose yet.
export const StoryPlanOutputSchema = z.object({
  title: z.string().min(1).max(255),
  chapters: z.array(z.object({
    title: z.string().min(1).max(255),
    summary: z.string().nullable().optional(),
    theme: z.string().nullable().optional(),
    memoryIds: z.array(z.string()).min(1),
    orderIndex: z.number().int().nonnegative(),
  })).min(1).max(12),
});

// Stage 2: one chapter's full narrative prose.
export const StoryChapterNarrativeOutputSchema = z.object({
  summary: z.string().nullable().optional(),
  narrative: z.string().min(1),
});

export const WrappedEditorialOutputSchema = z.object({
  slides: z.array(z.object({
    title: z.string().min(1).max(255),
    description: z.string(),
    type: z.string(),
    stats: z.record(z.any()),
  })).min(1),
});

export type MemoryCandidateOutputValidated = z.infer<typeof MemoryCandidateOutputSchema>;
export type StoryChapterOutputValidated = z.infer<typeof StoryChapterOutputSchema>;
export type WrappedEditorialOutputValidated = z.infer<typeof WrappedEditorialOutputSchema>;
export type StoryPlanOutputValidated = z.infer<typeof StoryPlanOutputSchema>;
export type StoryChapterNarrativeOutputValidated = z.infer<typeof StoryChapterNarrativeOutputSchema>;
