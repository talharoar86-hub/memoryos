import { AIProvider, AIProviderError } from '../provider';
import type { AIProviderType, AIMetadata, MemoryAnalysisInput, MemoryAnalysisOutput, MemoryCandidateInput, MemoryCandidateOutput, StoryChapterInput, StoryChapterOutput, WrappedEditorialInput, WrappedEditorialOutput, StoryPlanInput, StoryPlanOutput, StoryChapterNarrativeInput, StoryChapterNarrativeOutput } from '../types';

export class OpenAIProvider implements AIProvider {
  readonly type: AIProviderType = 'openai';
  readonly model: string;

  private apiKey: string;

  constructor(apiKey: string, model: string = 'gpt-4o-mini') {
    if (!apiKey) {
      throw new AIProviderError('OpenAI API key is required', 'MISSING_API_KEY', 'openai');
    }
    this.apiKey = apiKey;
    this.model = model;
  }

  async generateStructuredMemory(input: MemoryCandidateInput, promptVersion?: string): Promise<{ output: MemoryCandidateOutput[]; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }

  async generateMemoryAnalysis(_input: MemoryAnalysisInput, _promptVersion?: string): Promise<{ output: MemoryAnalysisOutput; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }

  async generateStructuredStory(input: StoryChapterInput, promptVersion?: string): Promise<{ output: StoryChapterOutput; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }

  async generateStructuredWrapped(input: WrappedEditorialInput, promptVersion?: string): Promise<{ output: WrappedEditorialOutput; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }

  async generateStoryPlan(input: StoryPlanInput, promptVersion?: string): Promise<{ output: StoryPlanOutput; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }

  async generateChapterNarrative(input: StoryChapterNarrativeInput, promptVersion?: string): Promise<{ output: StoryChapterNarrativeOutput; metadata: AIMetadata }> {
    throw new AIProviderError('OpenAI provider not yet implemented', 'NOT_IMPLEMENTED', 'openai');
  }
}
