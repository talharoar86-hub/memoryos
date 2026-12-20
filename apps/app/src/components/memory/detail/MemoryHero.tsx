'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { loadCardImage } from '@/lib/mediaFetchQueue';
import { displayImageUrl, isImageMedia, type MemoryMediaItem } from './format';

export function MemoryHero({
  media,
  index,
  title,
  onIndex,
  onOpen,
  overlay,
}: {
  media: MemoryMediaItem[];
  index: number;
  title: string;
  onIndex: (index: number) => void;
  onOpen: (index: number) => void;
  overlay?: ReactNode;
}) {
  const safeIndex = media.length === 0 ? 0 : Math.min(Math.max(index, 0), media.length - 1);

  useEffect(() => {
    let cancelled = false;
    const item = media[safeIndex];
    if (!item || !isImageMedia(item)) return undefined;
    const currentUrl = displayImageUrl(item.url);
    if (!currentUrl.startsWith('/api/')) return undefined;
    void loadCardImage(currentUrl).then(() => {
      if (cancelled) return;
      for (const neighbor of [media[safeIndex - 1], media[safeIndex + 1]]) {
        if (!neighbor || !isImageMedia(neighbor)) continue;
        const nextUrl = displayImageUrl(neighbor.url);
        if (nextUrl.startsWith('/api/')) void loadCardImage(nextUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [media, safeIndex]);

  if (media.length === 0) {
    return (
      <div className="mdx-hero mdx-hero-empty">
        <p>No photo for this memory yet</p>
      </div>
    );
  }

  const current = media[safeIndex];
  const multiple = media.length > 1;
  const image = isImageMedia(current);
  const kind = `${current.category || ''} ${current.mimeType || ''}`.toLowerCase();
  const playLabel = kind.includes('audio') ? 'Voice note' : kind.includes('video') ? 'Play video' : 'Open file';

  function step(delta: number) {
    const next = (safeIndex + delta + media.length) % media.length;
    onIndex(next);
  }

  return (
    <div className="mdx-hero">
      <button type="button" className="mdx-hero-hit" onClick={() => onOpen(safeIndex)} aria-label={image ? 'Open media' : playLabel}>
        {image ? (
          <AuthorizedMedia
            url={displayImageUrl(current.url)}
            mimeType={current.mimeType}
            category={current.category}
            alt={title}
            className="mdx-hero-media"
            interactive={false}
            pending="skeleton"
            imageLoading="eager"
          />
        ) : (
          <span className="mdx-hero-play">{playLabel}</span>
        )}
      </button>
      {multiple && (
        <>
          <button type="button" className="mdx-hero-nav mdx-hero-nav-prev" onClick={() => step(-1)} aria-label="Previous media">
            <Chevron direction="left" />
          </button>
          <button type="button" className="mdx-hero-nav mdx-hero-nav-next" onClick={() => step(1)} aria-label="Next media">
            <Chevron direction="right" />
          </button>
        </>
      )}
      {current.isCover && <span className="mdx-hero-pill mdx-hero-pill-top">Cover</span>}
      {multiple && (
        <span className="mdx-hero-pill mdx-hero-pill-count">
          {safeIndex + 1} / {media.length}
        </span>
      )}
      {overlay}
    </div>
  );
}

export function MemoryMediaStrip({
  media,
  activeIndex,
  onOpen,
}: {
  media: MemoryMediaItem[];
  activeIndex: number;
  onOpen: (index: number) => void;
}) {
  if (media.length < 2) return null;
  return (
    <section className="mdx-block">
      <div className="mdx-card">
      <div className="mdx-card-head">
        <h2 className="mdx-section-title">Moments from this memory</h2>
      </div>
      <div className="mdx-gallery">
        {media.map((item, index) => (
          <WhenVisible key={item.id} className={`mdx-thumb-wrap${item.isCover || index === activeIndex ? ' mdx-thumb-wrap-active' : ''}`}>
            <button type="button" className="mdx-thumb" onClick={() => onOpen(index)} aria-label={item.isCover ? 'Open cover media' : `Open media ${index + 1}`}>
              {isImageMedia(item) ? (
                <AuthorizedMedia
                  url={displayImageUrl(item.url)}
                  mimeType={item.mimeType}
                  category={item.category}
                  alt=""
                  className="mdx-thumb-media"
                  interactive={false}
                  pending="skeleton"
                  imageLoading="lazy"
                />
              ) : (
                <span className="mdx-thumb-kind">File</span>
              )}
              {item.isCover && <span className="mdx-thumb-cover">Cover</span>}
            </button>
          </WhenVisible>
        ))}
      </div>
      </div>
    </section>
  );
}

function WhenVisible({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '0px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {visible ? children : <div className="skeleton mdx-thumb-media" aria-hidden="true" />}
    </div>
  );
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {direction === 'left' ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
    </svg>
  );
}
