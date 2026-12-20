'use client';

import Link from 'next/link';
import type { Memory } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { formatMemoryDate, memoryPlace } from '@/lib/memoryExperience';
import { withReturnTo } from '@/lib/returnTo';
import { coverMediaIndex, orderMemoryMedia } from './format';

export function RelatedMemories({
  memory,
  memories,
  returnTo,
}: {
  memory: Memory;
  memories: Memory[];
  returnTo: string;
}) {
  const related = pickRelated(memory, memories);
  if (related.length === 0) return null;

  return (
    <section className="mdx-block">
      <h2 className="mdx-section-title">Related memories</h2>
      <div className="mdx-related">
      <div className="mdx-related-list">
        {related.map((item) => {
          const media = orderMemoryMedia(item.media);
          const cover = media[coverMediaIndex(media)];
          const date = formatMemoryDate(item.date, item.datePrecision);
          return (
            <Link key={item.id} href={withReturnTo(`/memories/${item.id}`, returnTo)} className="mdx-related-card">
              <span className="mdx-related-thumb">
                {cover ? (
                  <AuthorizedMedia
                    url={cover.url}
                    mimeType={cover.mimeType}
                    category={cover.category}
                    alt=""
                    className="mdx-related-img"
                    interactive={false}
                    pending="skeleton"
                    imageLoading="lazy"
                  />
                ) : (
                  <span className="mdx-related-empty" aria-hidden="true" />
                )}
              </span>
              <span className="mdx-related-copy">
                <span className="mdx-related-title">{item.title}</span>
                {date && <span className="mdx-related-date">{date}</span>}
              </span>
            </Link>
          );
        })}
      </div>
      </div>
    </section>
  );
}

function pickRelated(memory: Memory, memories: Memory[]): Memory[] {
  const people = new Set((memory.participantNames || []).map((name) => name.toLowerCase()));
  const tags = new Set((memory.tags || []).map((tag) => tag.toLowerCase()));
  const place = (memoryPlace(memory) || '').toLowerCase();
  const currentTime = timeOf(memory.date);

  const others = memories.filter((item) => item.id !== memory.id && item.status !== 'archived' && !item.isArchived);
  const ranked = others.map((item) => {
    const sharedPeople = (item.participantNames || []).filter((name) => people.has(name.toLowerCase())).length;
    const sharedTags = (item.tags || []).filter((tag) => tags.has(String(tag).toLowerCase())).length;
    const samePlace = place && (memoryPlace(item) || '').toLowerCase() === place ? 1 : 0;
    return {
      item,
      score: sharedPeople * 3 + sharedTags * 2 + samePlace,
      distance: Math.abs(timeOf(item.date) - currentTime),
    };
  });

  const linked = ranked.filter((entry) => entry.score > 0);
  const pool = (linked.length > 0 ? linked : ranked)
    .sort((a, b) => b.score - a.score || a.distance - b.distance);
  return pool.slice(0, 3).map((entry) => entry.item);
}

function timeOf(value?: string | null): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}
