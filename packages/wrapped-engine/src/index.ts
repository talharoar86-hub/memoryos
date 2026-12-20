import { Memory } from '@memoryos/types';

/**
 * Wrapped statistics summary for a relationship.
 * Similar to Spotify Wrapped — a period-based summary of memories.
 */
export interface WrappedSummary {
  period: string;
  totalMemories: number;
  topTags: { tag: string; count: number }[];
  topLocations: { name: string; count: number }[];
  memoriesByMonth: Record<string, number>;
  memoriesBySource: Record<string, number>;
  longestStreak: number;
  mostActiveMonth: string;
  quoteCount: number;
  firstMemoryDate: string | null;
  latestMemoryDate: string | null;
}

/**
 * Generates a Wrapped-style summary from a collection of memories.
 */
export function generateWrappedSummary(
  memories: Memory[],
  period: string = new Date().getFullYear().toString()
): WrappedSummary {
  if (memories.length === 0) {
    return {
      period,
      totalMemories: 0,
      topTags: [],
      topLocations: [],
      memoriesByMonth: {},
      memoriesBySource: {},
      longestStreak: 0,
      mostActiveMonth: 'N/A',
      quoteCount: 0,
      firstMemoryDate: null,
      latestMemoryDate: null,
    };
  }

  // Sort by date
  const sorted = [...memories].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Tag frequency
  const tagCounts: Record<string, number> = {};
  for (const mem of memories) {
    for (const tag of mem.tags) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }
  const topTags = Object.entries(tagCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  // Location frequency
  const locationCounts: Record<string, number> = {};
  for (const mem of memories) {
    if (mem.location?.name) {
      locationCounts[mem.location.name] = (locationCounts[mem.location.name] || 0) + 1;
    }
  }
  const topLocations = Object.entries(locationCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Memories by month
  const memoriesByMonth: Record<string, number> = {};
  for (const mem of memories) {
    const monthKey = new Date(mem.date).toLocaleDateString(undefined, {
      month: 'short',
      year: 'numeric',
    });
    memoriesByMonth[monthKey] = (memoriesByMonth[monthKey] || 0) + 1;
  }

  // Most active month
  const mostActiveMonth = Object.entries(memoriesByMonth).sort(
    ([, a], [, b]) => b - a
  )[0]?.[0] ?? 'N/A';

  // Memories by source
  const memoriesBySource: Record<string, number> = {};
  for (const mem of memories) {
    memoriesBySource[mem.source] = (memoriesBySource[mem.source] || 0) + 1;
  }

  // Streak calculation
  const longestStreak = calculateLongestStreak(sorted);

  // Quote count
  const quoteCount = memories.reduce((sum, m) => sum + (m.quotes?.length || 0), 0);

  return {
    period,
    totalMemories: memories.length,
    topTags,
    topLocations,
    memoriesByMonth,
    memoriesBySource,
    longestStreak,
    mostActiveMonth,
    quoteCount,
    firstMemoryDate: sorted[0].date.toISOString(),
    latestMemoryDate: sorted[sorted.length - 1].date.toISOString(),
  };
}

/**
 * Calculates the longest consecutive-day streak of memories.
 */
function calculateLongestStreak(sortedMemories: Memory[]): number {
  if (sortedMemories.length === 0) return 0;

  const uniqueDays = Array.from(
    new Set(
      sortedMemories.map((m) =>
        new Date(m.date).toISOString().split('T')[0]
      )
    )
  ).sort();

  let maxStreak = 1;
  let currentStreak = 1;

  for (let i = 1; i < uniqueDays.length; i++) {
    const prev = new Date(uniqueDays[i - 1]).getTime();
    const curr = new Date(uniqueDays[i]).getTime();
    const diffMs = curr - prev;
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (diffMs <= oneDayMs + 1000 && diffMs > 0) {
      currentStreak++;
    } else {
      maxStreak = Math.max(maxStreak, currentStreak);
      currentStreak = 1;
    }
  }

  return Math.max(maxStreak, currentStreak);
}

/**
 * Generates a fun fact card from the wrapped summary.
 */
export function generateFunFacts(summary: WrappedSummary): string[] {
  const facts: string[] = [];

  if (summary.totalMemories > 0) {
    facts.push(`You created ${summary.totalMemories} memories in ${summary.period}!`);
  }
  if (summary.longestStreak > 1) {
    facts.push(`Your longest memory streak was ${summary.longestStreak} days in a row.`);
  }
  if (summary.topTags.length > 0) {
    facts.push(`Your most used tag was #${summary.topTags[0].tag} (${summary.topTags[0].count} times).`);
  }
  if (summary.topLocations.length > 0) {
    facts.push(`Your favorite spot was ${summary.topLocations[0].name}.`);
  }
  if (summary.quoteCount > 0) {
    facts.push(`You captured ${summary.quoteCount} memorable quotes.`);
  }
  if (summary.mostActiveMonth !== 'N/A') {
    facts.push(`${summary.mostActiveMonth} was your most memory-filled month.`);
  }

  return facts;
}
