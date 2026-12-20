'use client';

import type { Memory } from '@memoryos/api-client';
import { whyThisMemoryMatters } from '@/lib/memoryExperience';

export function MemoryWhy({ memory }: { memory: Memory }) {
  const why = whyThisMemoryMatters(memory);
  if (!why) return null;
  return (
    <section className="mdx-block" aria-labelledby="why-memory">
      <h2 id="why-memory" className="mdx-section-title">Why this memory matters</h2>
      <div className="mdx-card mdx-why">
        <p className="mdx-why-text">“{why.text}”</p>
        <div className="mdx-why-meta">
          <span className="mdx-kicker">{why.ai ? 'AI reading' : 'Saved by you'}</span>
          {why.milestone && <span className="mdx-milestone">{why.milestone}</span>}
        </div>
      </div>
    </section>
  );
}
