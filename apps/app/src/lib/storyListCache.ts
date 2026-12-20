import type { Story } from '@memoryos/api-client';
import { peekCache, setCache } from '@/lib/queryCache';

function withoutStory(list: Story[] | null, id: string): Story[] {
  return (list ?? []).filter((item) => item.id !== id);
}

/** Move a story between the Story and Archive list caches immediately. */
export function relocateStoryInListCaches(collectionId: string, story: Story, archived: boolean) {
  const liveKey = `stories:collection:${collectionId}`;
  const archivedKey = `stories:collection:${collectionId}:archived`;
  const live = peekCache<Story[]>(liveKey);
  const archivedList = peekCache<Story[]>(archivedKey);
  const next: Story = {
    ...story,
    relationshipId: story.relationshipId || collectionId,
    publication: archived ? 'ARCHIVED' : 'CURRENT',
    archivedAt: archived ? (story.archivedAt || new Date().toISOString()) : null,
  };
  if (archived) {
    if (live) setCache(liveKey, withoutStory(live, story.id));
    setCache(archivedKey, [next, ...withoutStory(archivedList, story.id)]);
    return;
  }
  setCache(liveKey, [next, ...withoutStory(live, story.id)]);
  if (archivedList) setCache(archivedKey, withoutStory(archivedList, story.id));
}
