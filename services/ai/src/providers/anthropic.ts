import { AIProvider, AIProviderError } from '../provider';
import type { AIProviderType, AIMetadata, MemoryAnalysisInput, MemoryAnalysisOutput, MemoryCandidateInput, MemoryCandidateOutput, StoryChapterInput, StoryChapterOutput, WrappedEditorialInput, WrappedEditorialOutput, StoryPlanInput, StoryPlanOutput, StoryChapterNarrativeInput, StoryChapterNarrativeOutput } from '../types';

export class AnthropicProvider implements AIProvider {
  readonly type: AIProviderType = 'anthropic';
  readonly model: string;

  private apiKey: string;

  constructor(apiKey: string, model: string = 'claude-3-5-haiku-20241022') {
    if (!apiKey) {
      throw new AIProviderError('Anthropic API key is required', 'MISSING_API_KEY', 'anthropic');
    }
    this.apiKey = apiKey;
    this.model = model;
  }

  async generateStructuredMemory(input: MemoryCandidateInput, promptVersion?: string): Promise<{ output: MemoryCandidateOutput[]; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }

  async generateMemoryAnalysis(_input: MemoryAnalysisInput, _promptVersion?: string): Promise<{ output: MemoryAnalysisOutput; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }

  async generateStructuredStory(input: StoryChapterInput, promptVersion?: string): Promise<{ output: StoryChapterOutput; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }

  async generateStructuredWrapped(input: WrappedEditorialInput, promptVersion?: string): Promise<{ output: WrappedEditorialOutput; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }

  async generateStoryPlan(input: StoryPlanInput, promptVersion?: string): Promise<{ output: StoryPlanOutput; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }

  async generateChapterNarrative(input: StoryChapterNarrativeInput, promptVersion?: string): Promise<{ output: StoryChapterNarrativeOutput; metadata: AIMetadata }> {
    throw new AIProviderError('Anthropic provider not yet implemented', 'NOT_IMPLEMENTED', 'anthropic');
  }
}
