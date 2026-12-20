import type { Memory, ShareDocument } from '@memoryos/api-client';
import {
  formatMemoryDate,
  MEMORY_EMOTIONS,
  memoryEmotion,
  memoryPeople,
  memoryPlace,
} from '@/lib/memoryExperience';
import { asMemoryQuotes } from '@/lib/memoryQuotes';
import { coverMediaIndex, displayImageUrl, orderMemoryMedia, peopleLabel } from './format';
import type { MemoryCardInput } from './exportCanvas';
import type { ShareSelection } from './sessionState';

export function cleanShareFact(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/^[,.\s]+|[,.\s]+$/g, '').trim();
}

export function splitShareFacts(facts: string[]): { emotion: string | null; tags: string[] } {
  const cleaned = facts.map(cleanShareFact).filter(Boolean);
  const emotionIndex = cleaned.findIndex((fact) => (
    MEMORY_EMOTIONS.some((emotion) => emotion.toLowerCase() === fact.toLowerCase())
  ));
  if (emotionIndex < 0) return { emotion: null, tags: cleaned };
  const emotion = MEMORY_EMOTIONS.find((item) => item.toLowerCase() === cleaned[emotionIndex].toLowerCase()) || cleaned[emotionIndex];
  return { emotion, tags: cleaned.filter((_, index) => index !== emotionIndex) };
}

function shareDateLabel(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export function memoryStoryText(memory: Memory): string {
  const quotes = asMemoryQuotes(memory.quotes);
  const quote = quotes[0]?.text?.trim() || '';
  const description = (memory.description || '').trim();
  if (description && description !== quote) return description;
  return description || quote;
}

export function cardInputFromMemory(memory: Memory, selection: ShareSelection): MemoryCardInput {
  const media = orderMemoryMedia(memory.media);
  const cover = media[coverMediaIndex(media)];
  const people = memoryPeople(memory);
  const emotion = memoryEmotion(memory);
  const place = memoryPlace(memory);
  const tags = selection.facts
    ? (memory.tags || []).slice(0, 4).map((tag) => cleanShareFact(String(tag))).filter(Boolean)
    : [];
  return {
    title: memory.title,
    date: selection.facts || selection.story ? formatMemoryDate(memory.date, memory.datePrecision) : '',
    story: selection.story ? memoryStoryText(memory) : '',
    people: selection.people && people.length > 0 ? peopleLabel(people) : '',
    emotion: selection.facts && emotion ? emotion : '',
    tags,
    place: selection.location && place ? place : '',
    messageCount: null,
    mediaCount: selection.evidence ? (memory.media?.length ?? null) : null,
    heroUrl: selection.hero && cover?.url ? displayImageUrl(cover.url) : null,
    messages: [],
  };
}

export function cardFromShareDocument(document: ShareDocument): MemoryCardInput {
  const { emotion, tags } = splitShareFacts(document.selectedFacts);
  const place = document.location
    ? (document.location.placeName?.trim()
      || [document.location.latitude, document.location.longitude].filter((value) => value != null).join(', '))
    : '';
  return {
    title: document.title,
    date: shareDateLabel(document.date),
    story: document.story || '',
    people: document.selectedPeople.join(', '),
    emotion: emotion || '',
    tags,
    place,
    messageCount: document.evidence?.messageCount ?? null,
    mediaCount: document.evidence?.mediaCount ?? null,
    heroUrl: document.hero,
    messages: document.messages.map((message) => ({ sender: message.senderName, text: message.text })),
  };
}
