import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GeminiProvider } from '../src/providers/gemini';
import { OpenAIProvider } from '../src/providers/openai';
import { AnthropicProvider } from '../src/providers/anthropic';
import { AIProviderFactory, AIProviderRouter } from '../src/router';
import { validateMemoryCandidates, validateStoryChapters, validateWrappedEditorial } from '../src/provider';
import { MemoryCandidateInput, StoryChapterInput, WrappedEditorialInput } from '../src/types';

describe('AI Provider Contracts', () => {
  describe('GeminiProvider', () => {
    it('should throw on missing API key', () => {
      expect(() => new GeminiProvider('')).toThrow('Gemini API key is required');
    });

    it('should have correct type and model', () => {
      const provider = new GeminiProvider('test-key', 'gemini-1.5-flash');
      expect(provider.type).toBe('gemini');
      expect(provider.model).toBe('gemini-1.5-flash');
    });
  });

  describe('OpenAIProvider', () => {
    it('should throw on missing API key', () => {
      expect(() => new OpenAIProvider('')).toThrow('OpenAI API key is required');
    });

    it('should throw not yet implemented for all methods', async () => {
      const provider = new OpenAIProvider('test-key');
      await expect(provider.generateStructuredMemory({} as MemoryCandidateInput)).rejects.toThrow('not yet implemented');
      await expect(provider.generateStructuredStory({} as StoryChapterInput)).rejects.toThrow('not yet implemented');
      await expect(provider.generateStructuredWrapped({} as WrappedEditorialInput)).rejects.toThrow('not yet implemented');
    });
  });

  describe('AnthropicProvider', () => {
    it('should throw on missing API key', () => {
      expect(() => new AnthropicProvider('')).toThrow('Anthropic API key is required');
    });

    it('should throw not yet implemented for all methods', async () => {
      const provider = new AnthropicProvider('test-key');
      await expect(provider.generateStructuredMemory({} as MemoryCandidateInput)).rejects.toThrow('not yet implemented');
      await expect(provider.generateStructuredStory({} as StoryChapterInput)).rejects.toThrow('not yet implemented');
      await expect(provider.generateStructuredWrapped({} as WrappedEditorialInput)).rejects.toThrow('not yet implemented');
    });
  });

  describe('AIProviderFactory', () => {
    it('should create Gemini provider', () => {
      const provider = AIProviderFactory.create({ type: 'gemini', apiKey: 'test-key' });
      expect(provider.type).toBe('gemini');
    });

    it('should create OpenAI provider', () => {
      const provider = AIProviderFactory.create({ type: 'openai', apiKey: 'test-key' });
      expect(provider.type).toBe('openai');
    });

    it('should create Anthropic provider', () => {
      const provider = AIProviderFactory.create({ type: 'anthropic', apiKey: 'test-key' });
      expect(provider.type).toBe('anthropic');
    });

    it('should throw on unsupported provider', () => {
      expect(() => AIProviderFactory.create({ type: 'unknown' as any, apiKey: 'test' })).toThrow('Unsupported provider');
    });
  });

  describe('AIProviderRouter', () => {
    it('should delegate to provider', async () => {
      const router = new AIProviderRouter({ type: 'openai', apiKey: 'test' });
      await expect(router.generateStructuredMemory({} as MemoryCandidateInput)).rejects.toThrow('not yet implemented');
    });
  });

  describe('Zod Validation', () => {
    it('should validate valid memory candidate output', () => {
      const valid = {
        memories: [
          {
            title: 'Test Memory',
            description: 'A test memory',
            eventDate: '2023-08-12',
            location: 'Test Location',
            quote: 'Test quote',
            type: 'event',
            importance: 80,
            confidence: 90,
            sourceMessageIds: ['m1', 'm2'],
          },
        ],
      };
      expect(() => validateMemoryCandidates(valid)).not.toThrow();
    });

    it('should reject invalid memory candidate output', () => {
      const invalid = {
        memories: [
          {
            title: '',
            importance: -1,
            confidence: 101,
            sourceMessageIds: 'not-array',
          },
        ],
      };
      expect(() => validateMemoryCandidates(invalid)).toThrow();
    });

    it('should validate valid story chapter output', () => {
      const valid = {
        chapters: [
          {
            title: 'Chapter 1',
            description: 'Description',
            memoryIds: ['m1'],
            orderIndex: 0,
          },
        ],
      };
      expect(() => validateStoryChapters(valid)).not.toThrow();
    });

    it('should validate valid wrapped editorial output', () => {
      const valid = {
        slides: [
          {
            title: 'Slide 1',
            description: 'Description',
            type: 'overview',
            stats: {},
          },
        ],
      };
      expect(() => validateWrappedEditorial(valid)).not.toThrow();
    });
  });
});
