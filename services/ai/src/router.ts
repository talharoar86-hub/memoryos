import { AIProvider, AIProviderError } from './provider';
import type { AIProviderType } from './types';
import { GeminiProvider } from './providers/gemini';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';

export interface ProviderConfig {
  type: AIProviderType;
  apiKey: string;
  model?: string;
}

export class AIProviderFactory {
  static create(config: ProviderConfig): AIProvider {
    switch (config.type) {
      case 'gemini':
        return new GeminiProvider(config.apiKey, config.model);
      case 'openai':
        return new OpenAIProvider(config.apiKey, config.model);
      case 'anthropic':
        return new AnthropicProvider(config.apiKey, config.model);
      default:
        throw new AIProviderError(`Unsupported provider: ${config.type}`, 'UNSUPPORTED_PROVIDER', config.type);
    }
  }
}

export class AIProviderRouter {
  private provider: AIProvider;

  constructor(config: ProviderConfig) {
    this.provider = AIProviderFactory.create(config);
  }

  getProvider(): AIProvider {
    return this.provider;
  }

  async generateStructuredMemory(input: Parameters<AIProvider['generateStructuredMemory']>[0], promptVersion?: string) {
    return this.provider.generateStructuredMemory(input, promptVersion);
  }

  async generateMemoryAnalysis(input: Parameters<AIProvider['generateMemoryAnalysis']>[0], promptVersion?: string) {
    return this.provider.generateMemoryAnalysis(input, promptVersion);
  }

  async generateStructuredStory(input: Parameters<AIProvider['generateStructuredStory']>[0], promptVersion?: string) {
    return this.provider.generateStructuredStory(input, promptVersion);
  }

  async generateStructuredWrapped(input: Parameters<AIProvider['generateStructuredWrapped']>[0], promptVersion?: string) {
    return this.provider.generateStructuredWrapped(input, promptVersion);
  }

  async generateStoryPlan(input: Parameters<AIProvider['generateStoryPlan']>[0], promptVersion?: string) {
    return this.provider.generateStoryPlan(input, promptVersion);
  }

  async generateChapterNarrative(input: Parameters<AIProvider['generateChapterNarrative']>[0], promptVersion?: string) {
    return this.provider.generateChapterNarrative(input, promptVersion);
  }
}
