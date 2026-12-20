'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { apiClient, type Memory, type RelatedMemoryCard } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { displayImageUrl } from './format';
import { formatMemoryDate } from '@/lib/memoryExperience';
import { withReturnTo } from '@/lib/returnTo';

export function WhenNear({
  children,
  fallback,
  label,
}: {
  children: ReactNode;
  fallback?: ReactNode;
  label: string;
}) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || show) return;
    let idle: number | null = null;
    let timer = 0;
    let cancelled = false;
    function reveal() {
      const run = () => {
        if (!cancelled) setShow(true);
      };
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(run, { timeout: 1200 });
      else timer = window.setTimeout(run, 1);
    }
    if (typeof IntersectionObserver === 'undefined') {
      reveal();
      return () => {
        cancelled = true;
        if (idle !== null) cancelIdleCallback(idle);
        if (timer) window.clearTimeout(timer);
      };
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        reveal();
        observer.disconnect();
      }
    }, { rootMargin: '0px' });
    observer.observe(node);
    return () => {
      cancelled = true;
      observer.disconnect();
      if (idle !== null) cancelIdleCallback(idle);
      if (timer) window.clearTimeout(timer);
    };
  }, [show]);
  return (
    <div ref={ref} aria-busy={!show} aria-label={show ? undefined : label}>
      {show ? children : fallback}
    </div>
  );
}

export function LazyRelatedMemories({
  memory,
  returnTo,
}: {
  memory: Memory;
  returnTo: string;
}) {
  const [enabled, setEnabled] = useState(false);
  const [cards, setCards] = useState<RelatedMemoryCard[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const collectionId = memory.relationshipId || '';

  useEffect(() => {
    const node = ref.current;
    if (!node || enabled || !collectionId) return;
    if (typeof IntersectionObserver === 'undefined') {
      setEnabled(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setEnabled(true);
        observer.disconnect();
      }
    }, { rootMargin: '0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [collectionId, enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setError(false);
    apiClient.getRelatedMemories(memory.id).then((page) => {
      if (!cancelled) setCards(page.data);
    }).catch(() => {
      if (!cancelled) setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, enabled, memory.id]);

  if (!collectionId) return null;

  return (
    <div ref={ref}>
      {(!enabled || (!cards && !error)) && (
        <section className="mdx-block" aria-busy="true" aria-label="Loading related memories">
          <h2 className="mdx-section-title">Related memories</h2>
          <div className="skeleton mdx-skel-line" />
        </section>
      )}
      {error && (
        <section className="mdx-block">
          <h2 className="mdx-section-title">Related memories</h2>
          <p className="mdx-source-line">
            Related memories could not be loaded.{' '}
            <button type="button" className="mdx-link-btn" onClick={() => setAttempt((current) => current + 1)}>Retry</button>
          </p>
        </section>
      )}
      {cards && cards.length > 0 && (
        <section className="mdx-block">
          <div className="mdx-related">
            <div className="mdx-card-head">
              <h2 className="mdx-section-title">Related memories</h2>
            </div>
            <RelatedRail>
              {cards.map((item) => (
                <Link key={item.id} href={withReturnTo(`/memories/${item.id}`, returnTo)} className="mdx-related-card">
                  <span className="mdx-related-thumb">
                    {item.coverThumbnail ? (
                      <AuthorizedMedia
                        url={displayImageUrl(item.coverThumbnail)}
                        mimeType="image/jpeg"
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
                    {formatMemoryDate(item.date, 'day') && <span className="mdx-related-date">{formatMemoryDate(item.date, 'day')}</span>}
                  </span>
                </Link>
              ))}
            </RelatedRail>
          </div>
        </section>
      )}
    </div>
  );
}

function RelatedRail({ children }: { children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({
      left: el.scrollLeft > 4,
      right: max - el.scrollLeft > 4,
    });
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [update, children]);

  function move(direction: -1 | 1) {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction * Math.max(166, Math.round(el.clientWidth * 0.82)),
      behavior: reduce ? 'auto' : 'smooth',
    });
  }

  return (
    <div className="mdx-related-rail">
      {edges.left && (
        <button type="button" className="mdx-related-arrow mdx-related-arrow-left" onClick={() => move(-1)} aria-label="Previous related memories">
          <RailChevron direction="left" />
        </button>
      )}
      <div ref={scroller} className="mdx-related-list">
        {children}
      </div>
      {edges.right && (
        <button type="button" className="mdx-related-arrow mdx-related-arrow-right" onClick={() => move(1)} aria-label="Next related memories">
          <RailChevron direction="right" />
        </button>
      )}
    </div>
  );
}

function RailChevron({ direction }: { direction: 'left' | 'right' }) {
  const points = direction === 'left' ? '15 18 9 12 15 6' : '9 18 15 12 9 6';
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points={points} />
    </svg>
  );
}
