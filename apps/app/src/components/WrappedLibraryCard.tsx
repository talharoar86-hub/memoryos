'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { apiClient, type WrappedCardKind, type WrappedLibraryItem } from '@memoryos/api-client';

type CardState = 'ready' | 'generating' | 'failed';

interface WrappedLibraryCardProps {
  item: WrappedLibraryItem;
  latest: boolean;
  href: string;
  busy: boolean;
  onRegenerate: (sourceImportId: string) => void;
  onChanged: () => void;
}

function cardState(status: string): CardState {
  const value = status.trim().toUpperCase();
  if (value === 'FAILED' || value === 'FAILED_VALIDATION' || value === 'ERROR') return 'failed';
  if (value === 'COMPLETED' || value === 'READY') return 'ready';
  return 'generating';
}

function statusLabel(state: CardState): string {
  switch (state) {
    case 'ready':
      return 'Ready';
    case 'generating':
      return 'Generating';
    case 'failed':
      return 'Needs attention';
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function kindOf(item: WrappedLibraryItem): WrappedCardKind {
  if (item.kind === 'conversation' || item.kind === 'collection' || item.kind === 'yearly' || item.kind === 'media') return item.kind;
  return item.sourceImportId ? 'conversation' : 'collection';
}

function subtitleOf(item: WrappedLibraryItem, kind: WrappedCardKind): string {
  if (item.subtitle) return item.subtitle;
  switch (kind) {
    case 'yearly':
      return 'Yearly Wrapped';
    case 'collection':
      return item.collectionName ? `${item.collectionName} Collection` : 'Collection Wrapped';
    case 'media':
      return 'Photos and messages';
    case 'conversation':
      return 'WhatsApp conversation';
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function displayTitle(title: string): string {
  const withoutFile = title.replace(/\.(zip|txt|json|csv|html)$/i, '').trim();
  const withoutSuffix = withoutFile.replace(/\s*[·•|–-]\s*wrapped\s*$/i, '').trim();
  return withoutSuffix || 'Our Wrapped';
}

function formatPeriod(start?: string | null, end?: string | null): string | null {
  if (!start || !end) return null;
  const from = new Date(start);
  const to = new Date(end);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  const month = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  if (from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth()) return month(from);
  return `${month(from)} – ${month(to)}`;
}

function coverSrc(item: WrappedLibraryItem, kind: WrappedCardKind): string | null {
  if (kind !== 'collection' || !item.coverImageUrl) return null;
  if (!item.coverImageUrl.includes('/api/')) return item.coverImageUrl;
  try {
    const url = new URL(item.coverImageUrl, 'http://local');
    url.searchParams.set('w', '640');
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

function peopleLabel(count: number): string {
  return count === 1 ? '1 person' : `${count} people`;
}

function initial(name: string): string {
  const word = name.trim().split(/\s+/)[0] || '?';
  return word.slice(0, 1).toUpperCase();
}

function cardMetrics(item: WrappedLibraryItem): Array<{ key: string; value: string; label: string }> {
  const rows: Array<{ key: string; value: string; label: string }> = [];
  if (item.messageCount > 0) {
    rows.push({ key: 'messages', value: item.messageCount.toLocaleString(), label: item.messageCount === 1 ? 'Message' : 'Messages' });
  }
  if (item.memoryCount > 0) {
    rows.push({ key: 'memories', value: item.memoryCount.toLocaleString(), label: item.memoryCount === 1 ? 'Memory' : 'Memories' });
  }
  const media = item.mediaCount ?? 0;
  if (media > 0) rows.push({ key: 'media', value: media.toLocaleString(), label: 'Media' });
  return rows.slice(0, 3);
}

function errorText(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string' && err.message.trim()) return err.message;
  return fallback;
}

function ArrowIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

function MessageIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 1 1 18 0z" />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

function MediaIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="M21 15l-5-4-9 8" />
    </svg>
  );
}

function metricIcon(key: string) {
  switch (key) {
    case 'messages':
      return <MessageIcon />;
    case 'memories':
      return <MemoryIcon />;
    case 'media':
      return <MediaIcon />;
    default:
      return null;
  }
}

export function WrappedLibraryCard({ item, latest, href, busy, onRegenerate, onChanged }: WrappedLibraryCardProps) {
  const menuId = useId();
  const titleId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [working, setWorking] = useState<'rename' | 'delete' | 'export' | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);

  const state = cardState(item.status);
  const kind = kindOf(item);
  const title = displayTitle(item.title);
  const subtitle = subtitleOf(item, kind);
  const period = state === 'ready' ? formatPeriod(item.periodStart, item.periodEnd) : null;
  const metrics = state === 'ready' ? cardMetrics(item) : [];
  const names = item.participants.filter((name) => name.trim());
  const count = Math.max(item.participantCount ?? 0, names.length);
  const photo = coverFailed ? null : coverSrc(item, kind);
  const canRebuild = !!item.sourceImportId && !busy;

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    setConfirmDelete(false);
  };

  const saveTitle = async () => {
    const next = draft.trim().replace(/\s+/g, ' ');
    if (!next) {
      setRenameError('Enter a name.');
      return;
    }
    setWorking('rename');
    setRenameError(null);
    try {
      await apiClient.renameWrapped(item.id, next);
      setRenaming(false);
      onChanged();
    } catch (err) {
      setRenameError(errorText(err, 'Could not rename this Wrapped.'));
    } finally {
      setWorking(null);
    }
  };

  const remove = async () => {
    setWorking('delete');
    setActionError(null);
    try {
      await apiClient.deleteWrapped(item.id);
      closeMenu();
      onChanged();
    } catch (err) {
      setActionError(errorText(err, 'Could not delete this Wrapped.'));
    } finally {
      setWorking(null);
    }
  };

  const exportPoster = async () => {
    setWorking('export');
    setActionError(null);
    try {
      await apiClient.downloadWrapped(item.id);
      closeMenu();
    } catch (err) {
      setActionError(errorText(err, 'Could not export this Wrapped.'));
    } finally {
      setWorking(null);
    }
  };

  const face = (
    <>
      <div className={`wcard-cover wcard-cover-${kind}`} aria-hidden="true">
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="wcard-photo" onError={() => setCoverFailed(true)} />
        )}
        {kind === 'conversation' && (
          <span className="wcard-bubbles"><span /><span /></span>
        )}
        {kind === 'media' && !photo && (
          <svg className="wcard-media-art" viewBox="0 0 120 72" aria-hidden="true">
            <rect x="8" y="14" width="64" height="46" rx="10" fill="rgba(255,255,255,0.16)" />
            <circle cx="26" cy="30" r="6" fill="rgba(255,248,246,0.7)" />
            <path d="M16 54l16-14 10 8 14-16 16 22H16z" fill="rgba(255,248,246,0.45)" />
            <rect x="62" y="22" width="48" height="36" rx="10" fill="rgba(255,255,255,0.1)" />
          </svg>
        )}
        {kind === 'yearly' && (
          <span className="wcard-timeline"><span /><span /><span /><span /></span>
        )}
        <span className="wcard-motif" />
      </div>
      <div className="wcard-body">
        <div className="wcard-status-row">
          <span className={`wcard-status wcard-status-${state}`}>{statusLabel(state)}</span>
          {latest && <span className="wcard-latest">Latest</span>}
        </div>
        <h3 className="wcard-title" id={titleId}>{title}</h3>
        <p className="wcard-subtitle">{subtitle}</p>
        {count > 0 && (
          <div className="wcard-people">
            {names.length > 0 && (
              <span className="wcard-avatars" aria-hidden="true">
                {names.slice(0, 3).map((name) => (
                  <span key={name} className="wcard-avatar" title={name}>{initial(name)}</span>
                ))}
              </span>
            )}
            <span>{peopleLabel(count)}</span>
          </div>
        )}
        {period && (
          <p className="wcard-period">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M3 10h18" />
              <path d="M8 3v4" />
              <path d="M16 3v4" />
            </svg>
            {period}
          </p>
        )}
        {state === 'generating' && <p className="wcard-step">{item.stepLabel || 'Preparing your Wrapped'}</p>}
        {state === 'failed' && <p className="wcard-reason">{item.failureReason?.trim() || "This Wrapped didn't finish. Your chat is still safe."}</p>}
        {metrics.length > 0 && (
          <ul className="wcard-metrics">
            {metrics.map((metric) => (
              <li key={metric.key}>
                {metricIcon(metric.key)}
                <span className="wcard-metric-value">{metric.value}</span>
                <span className="wcard-metric-label">{metric.label}</span>
              </li>
            ))}
          </ul>
        )}
        {state !== 'failed' && (
          <span className="wcard-open">
            {state === 'generating' ? 'View progress' : 'Open'}
            <ArrowIcon />
          </span>
        )}
      </div>
    </>
  );

  return (
    <article className={`wcard wcard-${state} wcard-${kind}${menuOpen ? ' wcard-menu-open' : ''}`}>
      <div className="wcard-menu" ref={menuRef}>
        <button
          type="button"
          className="wcard-menu-btn"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          aria-label={`Actions for ${title}`}
          onClick={() => {
            setActionError(null);
            setConfirmDelete(false);
            setMenuOpen((open) => !open);
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.6" />
            <circle cx="12" cy="12" r="1.6" />
            <circle cx="19" cy="12" r="1.6" />
          </svg>
        </button>
        {menuOpen && (
          <div className="wcard-menu-list" id={menuId} role="menu">
            {confirmDelete ? (
              <div className="wcard-confirm">
                <p>Delete this Wrapped? The chat stays.</p>
                <div className="wcard-confirm-actions">
                  <button type="button" className="wcard-menu-item" onClick={() => setConfirmDelete(false)}>Cancel</button>
                  <button type="button" className="wcard-menu-item wcard-menu-danger" disabled={working === 'delete'} onClick={() => void remove()}>
                    {working === 'delete' ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button type="button" className="wcard-menu-item" role="menuitem" onClick={() => { setDraft(title); setRenameError(null); setRenaming(true); closeMenu(); }}>Rename</button>
                {state === 'ready' && canRebuild && (
                  <button type="button" className="wcard-menu-item" role="menuitem" disabled={busy} onClick={() => { closeMenu(); if (item.sourceImportId) onRegenerate(item.sourceImportId); }}>Regenerate</button>
                )}
                {state === 'ready' && (
                  <button type="button" className="wcard-menu-item" role="menuitem" disabled={working === 'export'} onClick={() => void exportPoster()}>
                    {working === 'export' ? 'Exporting…' : 'Export'}
                  </button>
                )}
                <button type="button" className="wcard-menu-item wcard-menu-danger" role="menuitem" onClick={() => setConfirmDelete(true)}>Delete</button>
              </>
            )}
            {actionError && <p className="wcard-menu-error" role="alert">{actionError}</p>}
          </div>
        )}
      </div>

      {renaming ? (
        <form
          className="wcard-rename"
          onSubmit={(event) => {
            event.preventDefault();
            void saveTitle();
          }}
        >
          <label className="visually-hidden" htmlFor={titleId}>Wrapped name</label>
          <input id={titleId} value={draft} maxLength={80} autoFocus onChange={(event) => setDraft(event.target.value)} />
          {renameError && <p role="alert">{renameError}</p>}
          <div className="wcard-rename-actions">
            <button type="button" onClick={() => setRenaming(false)}>Cancel</button>
            <button type="submit" disabled={working === 'rename'}>{working === 'rename' ? 'Saving…' : 'Save'}</button>
          </div>
        </form>
      ) : state === 'failed' ? (
        <div className="wcard-static">
          {face}
          {canRebuild ? (
            <button type="button" className="wcard-retry" disabled={busy} onClick={() => item.sourceImportId && onRegenerate(item.sourceImportId)}>
              {busy ? 'Starting…' : 'Retry'}
            </button>
          ) : (
            <p className="wcard-reason">This chat is no longer available to rebuild.</p>
          )}
        </div>
      ) : (
        <Link className="wcard-hit" href={href}>
          {face}
        </Link>
      )}
    </article>
  );
}
