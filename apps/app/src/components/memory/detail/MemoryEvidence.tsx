'use client';

import Link from 'next/link';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { DetailCard } from './MemoryOverview';
import { displayImageUrl, isImageMedia, type MemoryMediaItem } from './format';

function mediaKind(item: MemoryMediaItem): 'photo' | 'voice' | 'video' | 'file' {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  if (isImageMedia(item)) return 'photo';
  if (kind.includes('audio') || kind.includes('voice')) return 'voice';
  if (kind.includes('video')) return 'video';
  return 'file';
}

function mediaLabel(kind: ReturnType<typeof mediaKind>): string {
  switch (kind) {
    case 'photo':
      return 'Photo';
    case 'voice':
      return 'Voice note';
    case 'video':
      return 'Video';
    case 'file':
      return 'File';
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

export function MemoryEvidence({
  media,
  href,
  onOpen,
  onIntent,
}: {
  media: MemoryMediaItem[];
  href: string;
  onOpen: (index: number) => void;
  onIntent?: () => void;
}) {
  const shown = media.slice(0, 3);
  const extra = media.length - shown.length;

  return (
    <DetailCard title="Memory Evidence" icon={<ClipIcon />}>
      {shown.length > 0 && (
        <div className="mdx-evidence-row">
          {shown.map((item, index) => {
            const kind = mediaKind(item);
            return (
              <button key={item.id} type="button" className="mdx-evidence-chip" onClick={() => onOpen(index)}>
                {isImageMedia(item) ? (
                  <AuthorizedMedia
                    url={displayImageUrl(item.url)}
                    mimeType={item.mimeType}
                    category={item.category}
                    alt=""
                    className="mdx-evidence-visual"
                    interactive={false}
                    pending="skeleton"
                    imageLoading="lazy"
                  />
                ) : (
                  <span className="mdx-evidence-visual mdx-evidence-kind" aria-hidden="true">
                    <KindIcon kind={kind} />
                  </span>
                )}
                <span className="mdx-evidence-label">{mediaLabel(kind)}</span>
              </button>
            );
          })}
          {extra > 0 && (
            <Link href={href} className="mdx-evidence-chip" onPointerEnter={onIntent} onFocus={onIntent}>
              <span className="mdx-evidence-visual mdx-evidence-kind">+{extra}</span>
              <span className="mdx-evidence-label">more</span>
            </Link>
          )}
        </div>
      )}
      <Link href={href} className="mdx-found-link" onPointerEnter={onIntent} onFocus={onIntent}>
        <span>View evidence</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 12h14" />
          <path d="M13 6l6 6-6 6" />
        </svg>
      </Link>
    </DetailCard>
  );
}

function KindIcon({ kind }: { kind: ReturnType<typeof mediaKind> }) {
  switch (kind) {
    case 'photo':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="5" width="16" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.4" />
          <path d="M7 16l3.2-3.2a1 1 0 0 1 1.4 0L16 17" />
        </svg>
      );
    case 'voice':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M6 11a6 6 0 0 0 12 0M12 17v3" />
        </svg>
      );
    case 'video':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="6" width="12" height="12" rx="2" />
          <path d="M15 10l6-3v10l-6-3z" />
        </svg>
      );
    case 'file':
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5" />
        </svg>
      );
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function ClipIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M8 7V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2" />
      <rect x="4" y="7" width="12" height="14" rx="2" />
    </svg>
  );
}
