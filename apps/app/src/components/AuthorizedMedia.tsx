'use client';

import { useEffect, useState } from 'react';
import { fetchAuthenticatedBlob } from '@memoryos/api-client';
import { loadCardImage } from '@/lib/mediaFetchQueue';

function toApiPath(url: string): string {
  if (url.startsWith('/api/')) return url;
  try {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname.startsWith('/api/')) return `${parsed.pathname}${parsed.search}`;
  } catch {
    /* keep original */
  }
  return url;
}

export function AuthorizedMedia({
  url,
  mimeType,
  category,
  alt,
  className,
  interactive = true,
  pending = 'text',
  imageLoading = 'lazy',
  active = true,
}: {
  url: string;
  mimeType?: string | null;
  category?: string | null;
  alt: string;
  className?: string;
  /** When false, images render in place and the parent owns the gallery. */
  interactive?: boolean;
  pending?: 'text' | 'skeleton';
  imageLoading?: 'eager' | 'lazy';
  /** When false, skip the network request and keep a sized placeholder. */
  active?: boolean;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [isPending, setIsPending] = useState(true);
  const [lightbox, setLightbox] = useState(false);
  const [fetchedKind, setFetchedKind] = useState<'image' | 'video' | 'audio' | 'file' | null>(null);

  const kind = (category || mimeType || '').toLowerCase();
  const declaredImage = kind.includes('image');
  const isVideo = kind.includes('video') || fetchedKind === 'video';
  const isAudio = kind.includes('audio') || fetchedKind === 'audio';
  const isImage = declaredImage || fetchedKind === 'image';

  useEffect(() => {
    if (!active) {
      setObjectUrl(null);
      setFailed(false);
      setIsPending(false);
      return;
    }
    let revoked: string | null = null;
    let cancelled = false;
    setFailed(false);
    setIsPending(true);
    setObjectUrl(null);
    setFetchedKind(null);
    const path = toApiPath(url);
    if (!path.startsWith('/api/')) {
      setObjectUrl(url);
      setIsPending(false);
      return;
    }
    const pendingUrl = declaredImage
      ? loadCardImage(path)
      : fetchAuthenticatedBlob(path).then((blob) => {
        const type = blob.type.toLowerCase();
        if (!cancelled) {
          if (type.startsWith('image/')) setFetchedKind('image');
          else if (type.startsWith('video/')) setFetchedKind('video');
          else if (type.startsWith('audio/')) setFetchedKind('audio');
          else setFetchedKind('file');
        }
        const next = URL.createObjectURL(blob);
        revoked = next;
        return next;
      });
    pendingUrl
      .then((next) => {
        if (cancelled) return;
        setObjectUrl(next);
        setIsPending(false);
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setIsPending(false);
        }
      });
    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [url, active, declaredImage]);

  if (!active || isPending) {
    if (!active || pending === 'skeleton') {
      return <div className={`skeleton mdx-media-pending ${className || ''}`} aria-hidden="true" />;
    }
    return <div className="memory-detail-media-fallback">Loading media…</div>;
  }
  if (failed || !objectUrl) {
    return <div className="memory-detail-media-fallback">Media unavailable</div>;
  }

  if (isVideo) {
    return <video className={className} src={objectUrl} controls playsInline preload="none" />;
  }
  if (isAudio) {
    return <audio className={className} src={objectUrl} controls />;
  }
  if (!isImage) {
    return (
      <a href={objectUrl} target="_blank" rel="noreferrer" className="memory-detail-media-file">
        Open file
      </a>
    );
  }

  if (!interactive) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img src={objectUrl} alt={alt} className={className} loading={imageLoading} decoding="async" />
    );
  }

  return (
    <>
      <button type="button" className="memory-detail-media-open" onClick={() => setLightbox(true)} aria-label={alt}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={objectUrl} alt={alt} className={className} loading={imageLoading} decoding="async" />
      </button>
      {lightbox && (
        <div className="memory-detail-lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={objectUrl} alt={alt} />
        </div>
      )}
    </>
  );
}
