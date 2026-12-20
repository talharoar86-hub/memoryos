import type { Memory, MemoryDatePrecision } from '@memoryos/api-client';

export type MemoryMediaItem = NonNullable<Memory['media']>[number];

export function orderMemoryMedia(media: MemoryMediaItem[] | undefined): MemoryMediaItem[] {
  return [...(media || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}

export function coverMediaIndex(media: MemoryMediaItem[]): number {
  const index = media.findIndex((item) => item.isCover);
  return index >= 0 ? index : 0;
}

/** Matches the API thumbnail cap. A larger `w` is returned as the original file. */
const DISPLAY_IMAGE_WIDTH = 400;

export function displayImageUrl(url: string): string {
  if (!url.includes('/api/media/chat/') && !url.includes('/api/user-media/')) return url;
  if (/[?&]w=\d+/.test(url)) return url.replace(/([?&]w=)\d+/, `$1${DISPLAY_IMAGE_WIDTH}`);
  return `${url}${url.includes('?') ? '&' : '?'}w=${DISPLAY_IMAGE_WIDTH}`;
}

const IMAGE_EXT = /\.(jpe?g|png|gif|webp|bmp|heic|heif)(\?|$)/i;

export function isImageMedia(item: { mimeType?: string | null; category?: string | null; url?: string | null }): boolean {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  if (kind.includes('image') || kind.includes('photo') || kind.includes('sticker')) return true;
  return IMAGE_EXT.test(item.url || '');
}

export function isVisualMedia(item: { mimeType?: string | null; category?: string | null }): boolean {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  return kind.includes('image') || kind.includes('video');
}

export function normalizePrecision(value?: string | null): MemoryDatePrecision {
  switch (value) {
    case 'month':
    case 'year':
    case 'unknown':
    case 'day':
      return value;
    default:
      return 'day';
  }
}

export function precisionCaption(precision: MemoryDatePrecision): string {
  switch (precision) {
    case 'day':
      return 'Day';
    case 'month':
      return 'Month';
    case 'year':
      return 'Year';
    case 'unknown':
      return '';
    default: {
      const unreachable: never = precision;
      return unreachable;
    }
  }
}

export function formatCompactMemoryDate(date?: string | null, precision?: string | null): string {
  const resolved = normalizePrecision(precision);
  if (resolved === 'unknown') return 'Date unknown';
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  if (resolved === 'year') return String(parsed.getFullYear());
  if (resolved === 'month') {
    return parsed.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function peopleLabel(names: string[]): string {
  if (names.length <= 2) return names.join(' · ');
  return `${names.slice(0, 2).join(' · ')} +${names.length - 2}`;
}

export function personInitial(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

const EMOTION_MARK: Record<string, string> = {
  Love: '♥',
  Joy: '✧',
  Excitement: '○',
  Peace: '◦',
  Nostalgia: '◌',
  Funny: '☺',
  Proud: '✶',
  Surprise: '✦',
  Sad: '·',
  Grateful: '♡',
};

export function emotionMark(emotion: string): string {
  return EMOTION_MARK[emotion] || '○';
}

export function mediaSourceKind(source?: string | null): 'user' | 'memory' {
  return source === 'USER_ADDED' ? 'user' : 'memory';
}
