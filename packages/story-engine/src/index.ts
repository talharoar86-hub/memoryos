import { Memory, Story, Chapter } from '@memoryos/types';

/**
 * Groups memories into chronological chapters for story compilation.
 * Memories are sorted by date and split into chapter boundaries based
 * on temporal gaps between consecutive memories.
 */
export function groupMemoriesIntoChapters(
  memories: Memory[],
  maxGapDays: number = 30
): { title: string; memoryIds: string[] }[] {
  if (memories.length === 0) return [];

  const sorted = [...memories].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const chapters: { title: string; memoryIds: string[] }[] = [];
  let currentChapter: string[] = [sorted[0].id];
  let chapterStart = new Date(sorted[0].date);

  for (let i = 1; i < sorted.length; i++) {
    const prevDate = new Date(sorted[i - 1].date).getTime();
    const currDate = new Date(sorted[i].date).getTime();
    const gapMs = currDate - prevDate;
    const gapDays = gapMs / (1000 * 60 * 60 * 24);

    if (gapDays > maxGapDays) {
      // Close current chapter
      chapters.push({
        title: formatChapterTitle(chapterStart, new Date(sorted[i - 1].date)),
        memoryIds: [...currentChapter],
      });
      currentChapter = [sorted[i].id];
      chapterStart = new Date(sorted[i].date);
    } else {
      currentChapter.push(sorted[i].id);
    }
  }

  // Close final chapter
  chapters.push({
    title: formatChapterTitle(chapterStart, new Date(sorted[sorted.length - 1].date)),
    memoryIds: [...currentChapter],
  });

  return chapters;
}

/**
 * Formats a chapter title from start and end dates.
 */
function formatChapterTitle(start: Date, end: Date): string {
  const startStr = start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const endStr = end.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return startStr === endStr ? startStr : `${startStr} — ${endStr}`;
}

/**
 * Builds a complete Story object from a set of memories.
 */
export function buildStory(
  relationshipId: string,
  title: string,
  memories: Memory[],
  options?: { themeId?: string; coverImageUrl?: string }
): Omit<Story, 'id' | 'createdAt'> {
  const chapterGroups = groupMemoriesIntoChapters(memories);

  const chapters: Omit<Chapter, 'id'>[] = chapterGroups.map((group, index) => ({
    storyId: '', // Will be assigned after story creation
    title: group.title,
    description: null,
    memoryIds: group.memoryIds,
    orderIndex: index,
  }));

  return {
    relationshipId,
    title,
    coverImageUrl: options?.coverImageUrl ?? null,
    themeId: options?.themeId ?? null,
    chapters: chapters as Chapter[],
  };
}

/**
 * Extracts a narrative summary from memories for display.
 */
export function generateStorySummary(memories: Memory[]): string {
  if (memories.length === 0) return 'No memories to tell a story yet.';

  const earliest = memories.reduce((min, m) =>
    new Date(m.date) < new Date(min.date) ? m : min
  );
  const latest = memories.reduce((max, m) =>
    new Date(m.date) > new Date(max.date) ? m : max
  );

  const startDate = new Date(earliest.date).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const endDate = new Date(latest.date).toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return `A story of ${memories.length} memories from ${startDate} to ${endDate}.`;
}
