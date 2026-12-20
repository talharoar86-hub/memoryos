'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Memory } from '@memoryos/api-client';
import { loadCardImage } from '@/lib/mediaFetchQueue';
import { formatMemoryDate, memoryConfidenceLabel, memoryEmotion, memorySourceLabel } from '@/lib/memoryExperience';

interface MemoryCardProps {
  memory: Memory;
  onOpen?: (memory: Memory) => void;
  onFavorite?: (memory: Memory) => void;
  onEdit?: (memory: Memory) => void;
  onDelete?: (memory: Memory) => void;
  onShare?: (memory: Memory) => void;
  onArchive?: (memory: Memory) => void;
  archiveLabel?: string;
  onStudio?: (memory: Memory) => void;
  onEvidence?: (memory: Memory) => void;
  collectionTitle?: string;
  collectionLabel?: string;
  excerpt?: string;
  people?: string[];
  addedBy?: { displayName: string; avatarUrl?: string | null; isYou?: boolean };
  hideCollection?: boolean;
  variant?: 'default' | 'library';
  actionsAsMenu?: boolean;
}

function toApiPath(url: string): string {
  if (url.startsWith('/api/')) return url;
  try {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname.startsWith('/api/')) return parsed.pathname + parsed.search;
  } catch {
    /* keep original */
  }
  return url;
}

function isVideo(mimeType?: string | null, category?: string | null): boolean {
  return `${category || ''} ${mimeType || ''}`.toLowerCase().includes('video');
}

function thumbPath(url: string, mimeType?: string | null, category?: string | null): string {
  const path = toApiPath(url);
  if (!path.startsWith('/api/') || isVideo(mimeType, category) || /[?&]w=/.test(path)) return path;
  return path.includes('?') ? `${path}&w=400` : `${path}?w=400`;
}

function useOnScreen(enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled || visible) return;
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
    }, { rootMargin: '240px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, visible]);

  return { ref, visible };
}

function CardPreview({
  url,
  mimeType,
  category,
  active,
}: {
  url: string;
  mimeType?: string | null;
  category?: string | null;
  active: boolean;
}) {
  const video = isVideo(mimeType, category);
  const requestPath = thumbPath(url, mimeType, category);
  const external = !requestPath.startsWith('/api/');
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!active || video) return;
    if (external) {
      setSrc(requestPath);
      return;
    }
    let cancelled = false;
    loadCardImage(requestPath)
      .then((objectUrl) => {
        if (!cancelled) setSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [active, video, external, requestPath]);

  if (video) return <span className="memory-card-video-badge">Video</span>;
  if (!src) return null;
  return <img src={src} alt="" className="memory-card-cover-bg-image" loading="lazy" decoding="async" />;
}

function MenuGlyph({ children }: { children: ReactNode }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function MemoryActionsMenu({
  onEdit,
  onDelete,
  onShare,
  onArchive,
  onStudio,
  onEvidence,
  onFavorite,
  favoriteLabel,
  archiveLabel,
}: {
  onEdit?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onArchive?: () => void;
  archiveLabel?: string;
  onStudio?: () => void;
  onEvidence?: () => void;
  onFavorite?: () => void;
  favoriteLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointer = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const trigger = menuRef.current.querySelector('.memory-card-menu-trigger');
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setDropUp(spaceBelow < 260 && spaceAbove > spaceBelow);
  }, [open]);

  return (
    <div ref={menuRef} className={`memory-card-menu${open ? ' is-open' : ''}${dropUp ? ' is-up' : ''}`} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="memory-card-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Memory actions"
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>
      {open && (
        <div className="memory-card-menu-list" role="menu">
          {onEdit && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onEdit(); }}>
              <MenuGlyph><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></MenuGlyph>
              Edit
            </button>
          )}
          {onStudio && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onStudio(); }}>
              <MenuGlyph><path d="M12 3l1.6 4.2L18 8.8l-4.4 1.6L12 14.6l-1.6-4.2L6 8.8l4.4-1.6Z" /></MenuGlyph>
              Add to Studio
            </button>
          )}
          {onFavorite && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onFavorite(); }}>
              <MenuGlyph><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></MenuGlyph>
              {favoriteLabel || 'Favorite'}
            </button>
          )}
          {onEvidence && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onEvidence(); }}>
              <MenuGlyph><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></MenuGlyph>
              View evidence
            </button>
          )}
          {onShare && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onShare(); }}>
              <MenuGlyph><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.59 13.51l6.83 3.98" /><path d="M15.41 6.51l-6.82 3.98" /></MenuGlyph>
              Share
            </button>
          )}
          {onArchive && (
            <button type="button" role="menuitem" className="memory-card-menu-item" onClick={() => { setOpen(false); onArchive(); }}>
              <MenuGlyph><path d="M21 8v13H3V8" /><path d="M1 3h22v5H1z" /><path d="M10 12h4" /></MenuGlyph>
              {archiveLabel || 'Archive'}
            </button>
          )}
          {onDelete && <span className="memory-card-menu-divider" aria-hidden="true" />}
          {onDelete && (
            <button type="button" role="menuitem" className="memory-card-menu-item memory-card-menu-item-danger" onClick={() => { setOpen(false); onDelete(); }}>
              <MenuGlyph><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></MenuGlyph>
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MemoryCard({
  memory,
  onOpen,
  onFavorite,
  onEdit,
  onDelete,
  onShare,
  onArchive,
  archiveLabel,
  onStudio,
  onEvidence,
  collectionTitle,
  collectionLabel,
  excerpt,
  people,
  addedBy,
  hideCollection = false,
  variant = 'default',
  actionsAsMenu = false,
}: MemoryCardProps) {
  const isFavorite = !!memory.isFavorite;
  const hasMedia = (memory.media?.length || 0) > 0;
  const media = hasMedia ? memory.media![0] : null;
  const resolvedCollection = collectionTitle || collectionLabel || memory.collectionName || '';
  const formattedDate = formatMemoryDate(memory.date, memory.datePrecision);
  const emotion = memoryEmotion(memory);
  const confidence = memoryConfidenceLabel(memory);
  const isLibrary = variant === 'library';
  const hasSecondary = Boolean(onEdit || onDelete || onShare);
  const sourceLabel = memorySourceLabel(memory);
  const { ref, visible } = useOnScreen(Boolean(media?.url));

  return (
    <div
      ref={ref}
      className={`memory-card${isLibrary ? ' memory-card-library' : ''}`}
      onClick={() => onOpen?.(memory)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen?.(memory);
        }
      }}
    >
      <div className="memory-card-cover">
        {media?.url && (
          <CardPreview url={media.url} mimeType={media.mimeType} category={media.category} active={visible} />
        )}

        <span className="memory-card-source-badge">
          {sourceLabel}
        </span>

        {onFavorite && (
          <button
            type="button"
            className={`memory-card-favorite-btn ${isFavorite ? 'memory-card-favorite-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onFavorite(memory);
            }}
            aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill={isFavorite ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
        )}

        {!isLibrary && (
          <div className="memory-card-center-icon">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </div>
        )}
      </div>

      {isLibrary && actionsAsMenu && hasSecondary && (
        <MemoryActionsMenu
          onEdit={onEdit ? () => onEdit(memory) : undefined}
          onStudio={onStudio ? () => onStudio(memory) : undefined}
          onFavorite={onFavorite ? () => onFavorite(memory) : undefined}
          favoriteLabel={isFavorite ? 'Unfavorite' : 'Favorite'}
          onEvidence={onEvidence ? () => onEvidence(memory) : undefined}
          onShare={onShare ? () => onShare(memory) : undefined}
          onArchive={onArchive ? () => onArchive(memory) : undefined}
          archiveLabel={archiveLabel}
          onDelete={onDelete ? () => onDelete(memory) : undefined}
        />
      )}

      <div className="memory-card-body">
        {isLibrary ? (
          <>
            <h4 className="memory-card-title">{memory.title}</h4>
            {excerpt && <p className="memory-card-excerpt">{excerpt}</p>}
            {(emotion || (people && people.length > 0)) && (
              <div className="memory-card-chips">
                {emotion && (
                  <span className="memory-card-chip memory-card-chip-emotion">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                      <path d="M9 9h.01" />
                      <path d="M15 9h.01" />
                    </svg>
                    {emotion}
                  </span>
                )}
                {people && people.length > 0 && (
                  <span className="memory-card-chip memory-card-chip-people">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                    </svg>
                    {people.slice(0, 2).join(', ')}
                    {people.length > 2 ? ` +${people.length - 2}` : ''}
                  </span>
                )}
              </div>
            )}
            {confidence && (
              <p className="memory-card-signals">
                <span>{confidence}</span>
              </p>
            )}
            <div className="memory-card-foot">
              {formattedDate && (
                <span className="memory-card-chip memory-card-chip-date">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4" />
                    <path d="M8 2v4" />
                    <path d="M3 10h18" />
                  </svg>
                  {formattedDate}
                </span>
              )}
              {memory.visibility === 'PRIVATE' && (
                <span className="memory-card-chip memory-card-chip-private">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                  Private
                </span>
              )}
            </div>
            {addedBy && (
              <div className="memory-card-added-by">
                <span className="memory-card-added-avatar" aria-hidden="true">
                  {addedBy.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={addedBy.avatarUrl} alt="" />
                  ) : (
                    addedBy.displayName.slice(0, 1).toUpperCase()
                  )}
                </span>
                <span>{addedBy.isYou ? 'Added by you' : `Added by ${addedBy.displayName}`}</span>
              </div>
            )}
          </>
        ) : (
          <>
            <h4 className="memory-card-title">{memory.title}</h4>
            <div className="memory-card-meta-row">
          {!hideCollection && resolvedCollection && (
            <span className="memory-card-meta-item">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="memory-card-meta-icon"
              >
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
              <span className="memory-card-meta-text">{resolvedCollection}</span>
            </span>
          )}

          {!hideCollection && resolvedCollection && formattedDate && (
            <span className="memory-card-meta-dot">·</span>
          )}

          {formattedDate && (
            <span className="memory-card-meta-item">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="memory-card-meta-icon"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span className="memory-card-meta-text">{formattedDate}</span>
            </span>
          )}
        </div>
          </>
        )}

        {isLibrary && hasSecondary && !actionsAsMenu && (
          <div className="memory-card-actions" onClick={(e) => e.stopPropagation()}>
            {onEdit && (
              <button type="button" className="memory-card-action" onClick={() => onEdit(memory)}>
                Edit
              </button>
            )}
            {onShare && (
              <button type="button" className="memory-card-action" onClick={() => onShare(memory)}>
                Share
              </button>
            )}
            {onDelete && (
              <button type="button" className="memory-card-action memory-card-action-danger" onClick={() => onDelete(memory)}>
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
