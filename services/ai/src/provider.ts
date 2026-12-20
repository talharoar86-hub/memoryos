import { z } from 'zod';
import type { AIProviderType, AIMetadata, MemoryAnalysisInput, MemoryAnalysisOutput, MemoryCandidateInput, MemoryCandidateOutput, StoryChapterInput, StoryChapterOutput, WrappedEditorialInput, WrappedEditorialOutput, StoryPlanInput, StoryPlanOutput, StoryChapterNarrativeInput, StoryChapterNarrativeOutput } from './types';
import { MemoryAnalysisOutputSchema, MemoryCandidateOutputSchema, StoryChapterOutputSchema, WrappedEditorialOutputSchema, StoryPlanOutputSchema, StoryChapterNarrativeOutputSchema } from './types/schemas';

export interface AIProvider {
  readonly type: AIProviderType;
  readonly model: string;

  generateStructuredMemory(input: MemoryCandidateInput, promptVersion?: string): Promise<{ output: MemoryCandidateOutput[]; metadata: AIMetadata }>;
  generateMemoryAnalysis(input: MemoryAnalysisInput, promptVersion?: string): Promise<{ output: MemoryAnalysisOutput; metadata: AIMetadata }>;
  generateStructuredStory(input: StoryChapterInput, promptVersion?: string): Promise<{ output: StoryChapterOutput; metadata: AIMetadata }>;
  generateStructuredWrapped(input: WrappedEditorialInput, promptVersion?: string): Promise<{ output: WrappedEditorialOutput; metadata: AIMetadata }>;
  // Story V2 two-stage generation.
  generateStoryPlan(input: StoryPlanInput, promptVersion?: string): Promise<{ output: StoryPlanOutput; metadata: AIMetadata }>;
  generateChapterNarrative(input: StoryChapterNarrativeInput, promptVersion?: string): Promise<{ output: StoryChapterNarrativeOutput; metadata: AIMetadata }>;
}

export class AIProviderError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly provider: AIProviderType,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}

export function validateMemoryAnalysis(data: unknown): MemoryAnalysisOutput {
  return MemoryAnalysisOutputSchema.parse(data);
}

export function validateMemoryCandidates(data: unknown): MemoryCandidateOutput[] {
  let payload = data;
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const rec = payload as Record<string, unknown>;
    if (Array.isArray(rec.candidates) && !Array.isArray(rec.memories)) {
      payload = { memories: rec.candidates };
    }
  }
  const parsed = MemoryCandidateOutputSchema.parse(payload);
  return parsed.memories;
}

export function validateStoryChapters(data: unknown): StoryChapterOutput {
  return StoryChapterOutputSchema.parse(data);
}

export function validateStoryPlan(data: unknown): StoryPlanOutput {
  return StoryPlanOutputSchema.parse(data);
}

export function validateChapterNarrative(data: unknown): StoryChapterNarrativeOutput {
  return StoryChapterNarrativeOutputSchema.parse(data);
}

export function validateWrappedEditorial(data: unknown): WrappedEditorialOutput {
  return WrappedEditorialOutputSchema.parse(data);
}
