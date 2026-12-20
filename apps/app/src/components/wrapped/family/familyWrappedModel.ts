export type AwardKey = 'starter' | 'emoji' | 'media' | 'night' | 'reply';
export type RecordKey = 'day' | 'session' | 'streak' | 'stretch';
export type MediaKey = 'photo' | 'video' | 'audio' | 'file';

export interface StoryPerson {
  name: string;
  messageCount: number;
  percent: number;
  isCurrentUser: boolean;
}

export interface StorySnippet {
  text: string;
  speaker: string;
  date: string;
}

export interface StoryModel {
  title: string;
  voices: number;
  periodLabel: string | null;
  kindLabel: string;
  messageCount: number;
  memoryCount: number;
  mediaCount: number;
  emojiTotal: number | null;
  activeDays: number;
  longestStreak: number;
  balanceTitle: boolean;
  people: StoryPerson[];
  activity: { label: string; count: number }[];
  activityNoun: string;
  peakActivityLabel: string | null;
  peakActivityCount: number | null;
  awards: { key: AwardKey; title: string; name: string }[];
  words: { word: string; count: number }[];
  peakHourLabel: string | null;
  peakHour: number | null;
  earlyBirds: string[];
  nightOwls: string[];
  records: { key: RecordKey; value: string; label: string; note?: string }[];
  media: { key: MediaKey; label: string; count: number }[];
  emojis: { emoji: string; count: number | null }[];
  earliest: StorySnippet | null;
  latest: StorySnippet | null;
  summaries: { title: string; text: string }[];
  timeline: { date: string; title: string; detail: string }[];
  sourceLines: string[];
  generatedLabel: string | null;
}

export interface StoryInput {
  title: string;
  createdAt?: string | null;
  participants: { displayName: string }[];
  slides: { title?: string; description?: string | null }[];
  analytics: Record<string, unknown>;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const AWARD_KEYS: AwardKey[] = ['starter', 'emoji', 'media', 'night', 'reply'];

function asNumber(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function formatFull(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMonthKey(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month.slice(0, 3);
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short' });
}

function hourFromLabel(label: string | null): number | null {
  if (!label) return null;
  const match = /^(\d{1,2})\s*(AM|PM)$/i.exec(label.trim());
  if (!match) return null;
  const hour = Number(match[1]) % 12;
  return match[2].toUpperCase() === 'PM' ? hour + 12 : hour;
}

function kindLabel(spanMonths: number, chatType: string | null): string {
  if (spanMonths === 1) return 'Monthly Wrapped';
  if (spanMonths >= 10) return 'Yearly Wrapped';
  if (chatType === 'GROUP') return 'Group Wrapped';
  return 'Conversation Wrapped';
}

function isAwardKey(value: string): value is AwardKey {
  return AWARD_KEYS.some((key) => key === value);
}

export function buildWrappedStory(input: StoryInput): StoryModel {
  const analytics = input.analytics || {};
  const recap = (analytics.recap && typeof analytics.recap === 'object' ? analytics.recap : {}) as Record<string, unknown>;
  const messageCount = asNumber(analytics.messageCount);
  const memoryCount = asNumber(analytics.memoryCount);
  const spanMonths = asNumber(analytics.spanMonths);
  const chatType = asString(analytics.chatType);
  const people = Array.isArray(analytics.participantShares)
    ? analytics.participantShares
      .filter((person): person is Record<string, unknown> => !!person && typeof person === 'object')
      .map((person) => ({
        name: asString(person.name) || 'Someone',
        messageCount: asNumber(person.messageCount),
        percent: asNumber(person.percent),
        isCurrentUser: person.isCurrentUser === true,
      }))
      .filter((person) => person.messageCount > 0 || person.name)
      .sort((a, b) => b.messageCount - a.messageCount)
    : [];
  const voices = input.participants.length || asNumber(analytics.participantCount) || people.length;
  const monthly = Array.isArray(analytics.monthlySeries)
    ? analytics.monthlySeries.filter((point): point is { month: string; count: number } => !!point && typeof point === 'object' && typeof (point as { month?: unknown }).month === 'string')
      .map((point) => ({ label: formatMonthKey(point.month), count: asNumber(point.count) }))
    : [];
  const weekdays = Array.isArray(analytics.weekdaySeries)
    ? analytics.weekdaySeries.filter((point): point is { day: string; count: number } => !!point && typeof point === 'object')
    : [];
  const activeMonths = monthly.filter((point) => point.count > 0);
  const useMonths = spanMonths >= 3 && activeMonths.length >= 2;
  const activity = useMonths
    ? monthly
    : WEEKDAYS.map((day) => ({
      label: day.slice(0, 3),
      count: asNumber(weekdays.find((point) => point.day === day)?.count),
    })).filter(() => weekdays.length > 0);
  const activityHasSignal = activity.some((point) => point.count > 0);
  const visibleActivity = activityHasSignal ? activity : [];
  const peak = visibleActivity.reduce<{ label: string; count: number } | null>((best, point) => {
    if (!best || point.count > best.count) return point;
    return best;
  }, null);

  const awards = Array.isArray(recap.awards)
    ? recap.awards.flatMap((award) => {
      if (!award || typeof award !== 'object') return [];
      const key = asString((award as { key?: unknown }).key);
      const title = asString((award as { title?: unknown }).title);
      const name = asString((award as { name?: unknown }).name);
      if (!key || !title || !name || !isAwardKey(key)) return [];
      return [{ key, title, name }];
    })
    : [];

  const words = Array.isArray(recap.topWords)
    ? recap.topWords.flatMap((word) => {
      if (!word || typeof word !== 'object') return [];
      const text = asString((word as { word?: unknown }).word);
      const count = asNumber((word as { count?: unknown }).count);
      if (!text || count < 2) return [];
      return [{ word: text, count }];
    }).slice(0, 16)
    : [];

  const emojiStats = Array.isArray(recap.emojiStats)
    ? recap.emojiStats.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const emoji = asString((item as { emoji?: unknown }).emoji);
      const count = asNumber((item as { count?: unknown }).count);
      if (!emoji || count <= 0) return [];
      return [{ emoji, count: count as number | null }];
    }).slice(0, 5)
    : [];
  const emojis = emojiStats.length > 0
    ? emojiStats
    : (asString(analytics.topEmoji) ? [{ emoji: asString(analytics.topEmoji) as string, count: null }] : []);

  const media = [
    { key: 'photo' as const, label: 'Photos', count: asNumber(analytics.imageCount) },
    { key: 'video' as const, label: 'Videos', count: asNumber(analytics.videoCount) },
    { key: 'audio' as const, label: 'Audio', count: asNumber(analytics.audioCount) },
    { key: 'file' as const, label: 'Files', count: asNumber(analytics.documentCount) },
  ].filter((item) => item.count > 0);

  const busiestDayCount = asNumber(recap.busiestDayCount || analytics.busiestDayCount);
  const busiestDay = formatFull(asString(analytics.busiestDay));
  const sessionMinutes = asNumber(recap.longestSessionMinutes);
  const longestConversation = asNumber(analytics.longestConversation);
  const longestStreak = asNumber(analytics.longestStreak);
  const records: StoryModel['records'] = [];
  if (busiestDayCount > 0) {
    records.push({
      key: 'day',
      value: busiestDayCount.toLocaleString('en-US'),
      label: 'Most messages in one day',
      note: busiestDay || undefined,
    });
  }
  if (sessionMinutes > 0) {
    records.push({
      key: 'session',
      value: sessionMinutes >= 60 ? `${Math.floor(sessionMinutes / 60)} hr ${sessionMinutes % 60} min` : `${sessionMinutes} min`,
      label: 'Longest conversation session',
    });
  } else if (longestConversation > 1) {
    records.push({
      key: 'stretch',
      value: longestConversation.toLocaleString('en-US'),
      label: 'Messages in the longest session',
    });
  }
  if (longestStreak > 1) {
    records.push({
      key: 'streak',
      value: `${longestStreak} days`,
      label: 'Longest active streak',
    });
  }

  const toSnippet = (value: unknown): StorySnippet | null => {
    if (!value || typeof value !== 'object') return null;
    const text = asString((value as { text?: unknown }).text);
    const speaker = asString((value as { speaker?: unknown }).speaker) || 'Someone';
    const date = formatFull(asString((value as { timestamp?: unknown }).timestamp));
    if (!text || !date) return null;
    return { text, speaker, date };
  };
  const earliest = toSnippet(recap.earliest);
  const latest = toSnippet(recap.latest);
  const quoteText = analytics.quote && typeof analytics.quote === 'object' ? asString((analytics.quote as { text?: unknown }).text) : null;
  const quoteSpeaker = analytics.quote && typeof analytics.quote === 'object' ? asString((analytics.quote as { speaker?: unknown }).speaker) : null;
  const quoteDate = analytics.quote && typeof analytics.quote === 'object' ? formatFull(asString((analytics.quote as { timestamp?: unknown }).timestamp)) : null;
  const summaries = !earliest && !latest
    ? input.slides
      .map((slide) => ({ title: slide.title || 'From this chat', text: (slide.description || '').trim() }))
      .filter((slide) => slide.text)
      .slice(0, 2)
    : [];

  const timeline = Array.isArray(recap.timeline)
    ? recap.timeline.flatMap((event) => {
      if (!event || typeof event !== 'object') return [];
      const date = formatFull(asString((event as { date?: unknown }).date));
      const title = asString((event as { title?: unknown }).title);
      const detail = asString((event as { detail?: unknown }).detail) || '';
      if (!date || !title) return [];
      return [{ date, title, detail }];
    })
    : [];
  const fallbackTimeline = timeline.length > 0 ? timeline : [
    asString(analytics.firstMessageAt) ? { date: formatFull(asString(analytics.firstMessageAt)) || '', title: 'Conversation started', detail: '' } : null,
    asString(analytics.busiestDay) ? { date: formatFull(asString(analytics.busiestDay)) || '', title: 'Busiest day', detail: busiestDayCount > 0 ? `${busiestDayCount.toLocaleString('en-US')} messages` : '' } : null,
    asString(analytics.lastMessageAt) && asString(analytics.lastMessageAt) !== asString(analytics.firstMessageAt)
      ? { date: formatFull(asString(analytics.lastMessageAt)) || '', title: 'Latest messages', detail: '' }
      : null,
  ].filter((event): event is { date: string; title: string; detail: string } => !!event && !!event.date);

  const periodStart = formatFull(asString(analytics.firstMessageAt));
  const periodEnd = formatFull(asString(analytics.lastMessageAt));
  const periodLabel = periodStart && periodEnd ? (periodStart === periodEnd ? periodStart : `${periodStart} – ${periodEnd}`) : null;
  const generatedLabel = formatFull(input.createdAt);
  const emojiTotal = typeof recap.emojiTotal === 'number' ? asNumber(recap.emojiTotal) : null;
  const earlyBirds = Array.isArray(recap.earlyBirds) ? recap.earlyBirds.filter((name): name is string => typeof name === 'string' && name.trim().length > 0) : [];
  const nightOwls = Array.isArray(recap.nightOwls) ? recap.nightOwls.filter((name): name is string => typeof name === 'string' && name.trim().length > 0) : [];

  const sourceLines = [
    chatType === 'GROUP' ? 'Group conversation' : 'Conversation recap',
    periodLabel ? `Period: ${periodLabel}` : null,
    `${messageCount.toLocaleString('en-US')} messages counted`,
    'An active day is a date with at least one message.',
    'The longest streak counts consecutive active dates.',
    'A session ends after 2 hours of silence. Session length is the time from the first message to the last.',
    'Percents use messages matched to a name. Rounding can miss 100 by a little.',
    'Replies first means the most replies sent within 15 minutes of someone else.',
    'Early birds are 6:00–10:00. Night owls are 10:00 PM–2:00 AM. Times follow the timestamps stored on the chat.',
    'Media totals count saved photos, videos, audio, and files. The media award counts messages that included a file.',
    'Quotes and highlights are lines from this chat. They are not new saved memories.',
    generatedLabel ? `Generated ${generatedLabel}` : null,
  ].filter((line): line is string => !!line);

  return {
    title: input.title,
    voices,
    periodLabel,
    kindLabel: kindLabel(spanMonths, chatType),
    messageCount,
    memoryCount,
    mediaCount: asNumber(analytics.mediaCount),
    emojiTotal: emojiTotal && emojiTotal > 0 ? emojiTotal : emojiTotal === 0 ? 0 : null,
    activeDays: asNumber(analytics.activeDays),
    longestStreak,
    balanceTitle: (voices || people.length) <= 2,
    people,
    activity: visibleActivity,
    activityNoun: useMonths ? 'month' : 'day',
    peakActivityLabel: peak && peak.count > 0 ? peak.label : null,
    peakActivityCount: peak && peak.count > 0 ? peak.count : null,
    awards,
    words,
    peakHourLabel: asString(analytics.favoriteHour),
    peakHour: typeof recap.peakHour === 'number' ? asNumber(recap.peakHour) : hourFromLabel(asString(analytics.favoriteHour)),
    earlyBirds,
    nightOwls,
    records: records.slice(0, 4),
    media,
    emojis,
    earliest,
    latest,
    summaries: summaries.length > 0 ? summaries : (!earliest && quoteText && quoteDate ? [{
      title: 'From the chat',
      text: quoteSpeaker ? `${quoteSpeaker}: ${quoteText}` : quoteText,
    }] : []),
    timeline: fallbackTimeline,
    sourceLines,
    generatedLabel,
  };
}
