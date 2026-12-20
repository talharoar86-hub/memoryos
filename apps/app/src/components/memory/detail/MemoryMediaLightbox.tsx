'use client';

import { useEffect, useRef, useState } from 'react';
import { fetchAuthenticatedBlob } from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { displayImageUrl, isImageMedia, mediaSourceKind, type MemoryMediaItem } from './format';

function mediaApiPath(url: string): string | null {
  if (url.startsWith('/api/')) return url;
  try {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname.startsWith('/api/')) return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
  return null;
}

function fileName(item: MemoryMediaItem, index: number): string {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  const ext = kind.includes('video') ? 'mp4' : kind.includes('audio') ? 'm4a' : 'jpg';
  return `memory-${index + 1}.${ext}`;
}

export function MemoryMediaLightbox({
  media,
  index,
  title,
  busy,
  isFavorite,
  privacy,
  onClose,
  onIndex,
  onSetCover,
  onRemove,
  onFavorite,
  pollHref,
}: {
  media: MemoryMediaItem[];
  index: number;
  title: string;
  busy?: boolean;
  isFavorite?: boolean;
  privacy?: 'PRIVATE' | 'SHARED';
  onClose: () => void;
  onIndex: (index: number) => void;
  onSetCover: (item: MemoryMediaItem) => void;
  onRemove: (item: MemoryMediaItem) => void;
  onFavorite?: () => void;
  pollHref?: string | null;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [controls, setControls] = useState(true);
  const [more, setMore] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const safeIndex = media.length === 0 ? 0 : Math.min(Math.max(index, 0), media.length - 1);
  const current = media[safeIndex];

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (more) setMore(false);
        else onClose();
      }
      if (event.key === 'ArrowLeft' && media.length > 1) onIndex((safeIndex - 1 + media.length) % media.length);
      if (event.key === 'ArrowRight' && media.length > 1) onIndex((safeIndex + 1) % media.length);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [media.length, more, onClose, onIndex, safeIndex]);

  if (!current) return null;
  const canCover = mediaSourceKind(current.source) === 'memory';
  const audio = `${current.category || ''} ${current.mimeType || ''}`.toLowerCase().includes('audio');

  function step(delta: number) {
    onIndex((safeIndex + delta + media.length) % media.length);
  }

  async function withFile(action: 'download' | 'share') {
    const path = mediaApiPath(current.url);
    if (!path) {
      setNotice('This file cannot be saved from here.');
      return;
    }
    try {
      const blob = await fetchAuthenticatedBlob(path);
      if (action === 'download') {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName(current, safeIndex);
        anchor.click();
        URL.revokeObjectURL(url);
        setNotice('Download started.');
        return;
      }
      const file = new File([blob], fileName(current, safeIndex), { type: blob.type || current.mimeType || 'application/octet-stream' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title });
        return;
      }
      setNotice('Sharing is not available on this device.');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setNotice(action === 'download' ? 'Download failed.' : 'Sharing failed.');
    }
  }

  return (
    <div className="mdx-lightbox" role="dialog" aria-modal="true" aria-label={title}>
      <header className={`mdx-lightbox-bar${controls ? '' : ' mdx-lightbox-chrome-hidden'}`} aria-hidden={!controls}>
        <button ref={closeRef} type="button" className="mdx-lightbox-close" onClick={onClose} aria-label="Close" tabIndex={controls ? 0 : -1}>
          ×
        </button>
        <p className="mdx-lightbox-count">
          <span className="mdx-sr" aria-live="polite">Media {safeIndex + 1} of {media.length}</span>
          {safeIndex + 1} / {media.length}
        </p>
        <button type="button" className="mdx-lightbox-close" aria-label="More" aria-expanded={more} tabIndex={controls ? 0 : -1} onClick={() => setMore((value) => !value)}>
          ···
        </button>
      </header>
      {more && controls && (
        <div className="mdx-viewer-more" role="menu">
          <button type="button" role="menuitem" disabled={busy || !!current.isCover || !canCover} onClick={() => { setMore(false); onSetCover(current); }}>
            {current.isCover ? 'Cover' : 'Set as cover'}
          </button>
          <button type="button" role="menuitem" disabled={busy} onClick={() => { setMore(false); onRemove(current); }}>Remove</button>
        </div>
      )}

      <div
        className="mdx-lightbox-stage"
        onPointerDown={(event) => {
          start.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          if (!start.current) return;
          const dx = event.clientX - start.current.x;
          const dy = event.clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)) {
            if (Math.abs(dx) < 12 && Math.abs(dy) < 12) setControls((value) => !value);
            return;
          }
          step(dx < 0 ? 1 : -1);
        }}
      >
        {audio ? (
          <div className="mdx-audio-card">
            <p>Voice note</p>
            <AuthorizedMedia
              url={current.url}
              mimeType={current.mimeType}
              category={current.category}
              alt={title}
              className="mdx-lightbox-audio"
              interactive={false}
              pending="skeleton"
            />
          </div>
        ) : (
          <AuthorizedMedia
            url={current.url}
            mimeType={current.mimeType}
            category={current.category}
            alt={title}
            className="mdx-lightbox-media"
            interactive={false}
            pending="skeleton"
            imageLoading="eager"
          />
        )}
      </div>

      <footer className={`mdx-lightbox-foot${controls ? '' : ' mdx-lightbox-chrome-hidden'}`} aria-hidden={!controls}>
        <div className="mdx-lightbox-thumbs">
          {media.map((item, itemIndex) => {
            const near = Math.abs(itemIndex - safeIndex) <= 2;
            return (
              <button
                key={item.id}
                type="button"
                className={`mdx-lightbox-thumb${itemIndex === safeIndex ? ' mdx-lightbox-thumb-active' : ''}`}
                onClick={() => onIndex(itemIndex)}
                aria-label={`Show media ${itemIndex + 1}`}
                aria-current={itemIndex === safeIndex}
                tabIndex={controls ? 0 : -1}
              >
                {near && isImageMedia(item) ? (
                  <AuthorizedMedia
                    url={displayImageUrl(item.url)}
                    mimeType={item.mimeType}
                    category={item.category}
                    alt=""
                    className="mdx-lightbox-thumb-media"
                    interactive={false}
                    pending="skeleton"
                    imageLoading="lazy"
                  />
                ) : (
                  <span className="mdx-thumb-kind">{isImageMedia(item) ? '' : 'File'}</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mdx-lightbox-actions">
          {privacy === 'PRIVATE' && <span className="mdx-privacy-pill">Private</span>}
          <button type="button" className="mdx-lightbox-action" onClick={() => { void withFile('download'); }} tabIndex={controls ? 0 : -1}>Download</button>
          <button type="button" className="mdx-lightbox-action" onClick={() => { void withFile('share'); }} tabIndex={controls ? 0 : -1}>Share</button>
          {pollHref && (
            <a className="mdx-lightbox-action" href={pollHref}>Create a poll about this photo</a>
          )}
          {onFavorite && (
            <button type="button" className="mdx-lightbox-action" onClick={onFavorite} aria-pressed={isFavorite} tabIndex={controls ? 0 : -1}>
              {isFavorite ? 'Favorited' : 'Favorite'}
            </button>
          )}
        </div>
        {notice && <p className="mdx-lightbox-notice" role="status">{notice}</p>}
      </footer>
    </div>
  );
}
