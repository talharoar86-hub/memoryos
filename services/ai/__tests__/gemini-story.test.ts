import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GeminiProvider } from '../src/providers/gemini';
import { StoryChapterOutputSchema } from '../src/types/schemas';
import { z } from 'zod';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => {
  const MockGoogleGenAI = vi.fn(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  }));
  return { GoogleGenAI: MockGoogleGenAI };
});

describe('GeminiProvider Story Generation', () => {
  let provider: GeminiProvider;

  beforeEach(() => {
    provider = new GeminiProvider('test-api-key', 'gemini-3.5-flash');
    mockGenerateContent.mockClear();
  });

  it('should return validated story chapters from valid AI output', async () => {
    const validOutput = {
      chapters: [
        { title: 'Chapter 1', description: 'Desc', memoryIds: ['m1'], orderIndex: 0 },
        { title: 'Chapter 2', description: 'Desc', memoryIds: ['m2'], orderIndex: 1 },
      ],
    };
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify(validOutput),
    });

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
        { id: 'm2', title: 'Memory 2', description: 'Desc', date: new Date('2023-06-01'), quotes: [] },
      ],
    };

    const result = await provider.generateStructuredStory(input);
    expect(result.output.chapters).toHaveLength(2);
    expect(result.output.chapters[0].title).toBe('Chapter 1');
    expect(result.metadata.provider).toBe('gemini');
    expect(result.metadata.model).toBe('gemini-3.5-flash');
    expect(result.metadata.promptVersion).toBe('story-v1');
  });

  it('should throw INVALID_OUTPUT on malformed AI output', async () => {
    mockGenerateContent.mockResolvedValue({
      text: 'not valid json {{{',
    });

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    await expect(provider.generateStructuredStory(input)).rejects.toThrow('Invalid AI output');
    await expect(provider.generateStructuredStory(input)).rejects.toMatchObject({ code: 'INVALID_OUTPUT' });
  });

  it('should throw INVALID_OUTPUT when AI output fails Zod validation', async () => {
    const invalidOutput = {
      chapters: [
        { title: '', memoryIds: 'not-array', orderIndex: -1 },
      ],
    };
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify(invalidOutput),
    });

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    await expect(provider.generateStructuredStory(input)).rejects.toThrow('Invalid AI output');
    await expect(provider.generateStructuredStory(input)).rejects.toMatchObject({ code: 'INVALID_OUTPUT' });
  });

  it('should try the next Gemini model when the primary is unavailable', async () => {
    mockGenerateContent
      .mockRejectedValueOnce(new Error('503 UNAVAILABLE'))
      .mockRejectedValueOnce(new Error('503 UNAVAILABLE'))
      .mockResolvedValueOnce({
        text: JSON.stringify({ chapters: [{ title: 'Chapter 1', description: 'Desc', memoryIds: ['m1'], orderIndex: 0 }] }),
      });

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    const result = await provider.generateStructuredStory(input);
    expect(result.output.chapters).toHaveLength(1);
    expect(mockGenerateContent).toHaveBeenCalledTimes(3);
    expect(mockGenerateContent.mock.calls[0][0].model).toBe('gemini-3.5-flash');
    expect(mockGenerateContent.mock.calls[1][0].model).toBe('gemini-flash-latest');
    expect(result.metadata.model).toBe('gemini-3.8-flash');
  }, 10000);

  it('should throw PROVIDER_ERROR after every fallback model is unavailable', async () => {
    mockGenerateContent.mockRejectedValue(new Error('503 UNAVAILABLE'));

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    const promise = provider.generateStructuredStory(input);
    await expect(promise).rejects.toThrow('503 UNAVAILABLE');
    await expect(promise).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(3);
  }, 10000);

  it('should throw PROVIDER_ERROR on non-retryable error', async () => {
    mockGenerateContent.mockRejectedValue(new Error('401 Unauthorized'));

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    const promise = provider.generateStructuredStory(input);
    await expect(promise).rejects.toThrow('401 Unauthorized');
    await expect(promise).rejects.toMatchObject({ code: 'PROVIDER_ERROR' });
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('should never return a fallback when AI fails', async () => {
    mockGenerateContent.mockRejectedValue(new Error('API error'));

    const input = {
      relationshipId: 'rel-1',
      memories: [
        { id: 'm1', title: 'Memory 1', description: 'Desc', date: new Date('2023-01-01'), quotes: [] },
      ],
    };

    await expect(provider.generateStructuredStory(input)).rejects.toThrow();
  });
});
