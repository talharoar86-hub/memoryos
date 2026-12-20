import { Memory, Story } from '@memoryos/types';
import { StudioTemplate, StudioSourceType } from '../types';
import { getTemplateById } from '../templates';

export interface StudioMapperInput {
  templateId: string;
  sourceType: StudioSourceType;
  sourceId: string;
  memory?: Memory;
  story?: Story;
  wrapped?: Record<string, any>;
}

export interface StudioMapperOutput {
  [key: string]: any;
}

export function mapSourceToTemplatePayload(input: StudioMapperInput): StudioMapperOutput {
  const template = getTemplateById(input.templateId);
  if (!template) {
    throw new Error(`Template ${input.templateId} not found`);
  }

  const payload: StudioMapperOutput = {};

  switch (input.sourceType) {
    case 'MEMORY':
      if (!input.memory) throw new Error('Memory source required');
      return mapMemoryToPayload(input.memory, template);
    case 'STORY':
      if (!input.story) throw new Error('Story source required');
      return mapStoryToPayload(input.story, template);
    case 'WRAPPED':
      if (!input.wrapped) throw new Error('Wrapped source required');
      return mapWrappedToPayload(input.wrapped, template);
    case 'MANUAL':
      return mapManualToPayload(input, template);
    default:
      throw new Error(`Unsupported source type: ${input.sourceType}`);
  }
}

function mapMemoryToPayload(memory: Memory, template: StudioTemplate): StudioMapperOutput {
  const payload: StudioMapperOutput = {
    title: memory.title,
    date: memory.date ? new Date(memory.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
    location: memory.location?.name || '',
    quote: (Array.isArray(memory.quotes) ? memory.quotes[0]?.text : (memory.quotes as { text?: string } | undefined)?.text) || '',
    heroImage: memory.media?.[0]?.url || '',
    subtitle: memory.description || '',
  };

  template.requiredFields.forEach((field: string) => {
    if (!(field in payload) || payload[field] === '' || payload[field] === undefined) {
      payload[field] = null;
    }
  });

  template.optionalFields.forEach((field: string) => {
    if (!(field in payload)) {
      payload[field] = null;
    }
  });

  return payload;
}

function mapStoryToPayload(story: Story, template: StudioTemplate): StudioMapperOutput {
  const payload: StudioMapperOutput = {
    title: story.title,
    date: story.createdAt ? new Date(story.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
    quote: story.coverImageUrl || '',
    heroImage: story.coverImageUrl || '',
    subtitle: `${story.chapters?.length || 0} chapters`,
  };

  template.requiredFields.forEach((field: string) => {
    if (!(field in payload) || payload[field] === '' || payload[field] === undefined) {
      payload[field] = null;
    }
  });

  template.optionalFields.forEach((field: string) => {
    if (!(field in payload)) {
      payload[field] = null;
    }
  });

  return payload;
}

function mapWrappedToPayload(wrapped: Record<string, any>, template: StudioTemplate): StudioMapperOutput {
  const payload: StudioMapperOutput = {
    title: 'Our Year in Review',
    messageCount: wrapped.messageCount || 0,
    daysTogether: wrapped.activeDays || 0,
    favoriteEmoji: wrapped.topEmojis?.[0] || '',
    topMonth: wrapped.monthlyActivity?.[0]?.month || '',
    highlights: wrapped.highlights?.join('\n') || '',
  };

  template.requiredFields.forEach((field: string) => {
    if (!(field in payload) || payload[field] === '' || payload[field] === undefined) {
      payload[field] = null;
    }
  });

  template.optionalFields.forEach((field: string) => {
    if (!(field in payload)) {
      payload[field] = null;
    }
  });

  return payload;
}

function mapManualToPayload(input: StudioMapperInput, template: StudioTemplate): StudioMapperOutput {
  const manualData = (input as any).manualData || {};
  const payload: StudioMapperOutput = { ...manualData };

  template.requiredFields.forEach((field: string) => {
    if (!(field in payload) || payload[field] === '' || payload[field] === undefined) {
      payload[field] = null;
    }
  });

  template.optionalFields.forEach((field: string) => {
    if (!(field in payload)) {
      payload[field] = null;
    }
  });

  return payload;
}

export function validateTemplateSourceCompatibility(
  template: StudioTemplate,
  sourceType: StudioSourceType
): boolean {
  return template.sourceTypes.includes(sourceType);
}

export function validateRequiredFields(payload: StudioMapperOutput, template: StudioTemplate): { valid: boolean; missing: string[] } {
  const missing = template.requiredFields.filter((field: string) => {
    const value = payload[field];
    return value === null || value === undefined || value === '';
  });

  return {
    valid: missing.length === 0,
    missing,
  };
}
