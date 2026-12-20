'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CollectionCoverArt } from '@/components/CollectionArt';
import { ErrorState } from '@/components/ErrorState';
import { useCollectionHeader, useRefreshWhileVisible } from '@/hooks/useData';
import { collectionBannerSrc, categoryLabel } from '@/lib/collectionCategory';

/** Grammar-correct member count ("1 member" / "2 members"). */
function memberLabel(count: number): string {
  return `${count} member${count === 1 ? '' : 's'}`;
}

type StatKind = 'memories' | 'stories' | 'wrapped' | 'members';

function StatIcon({ kind }: { kind: StatKind }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (kind === 'memories') {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" {...common} aria-hidden="true">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
    );
  }
  if (kind === 'stories') {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" {...common} aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  if (kind === 'wrapped') {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" {...common} aria-hidden="true">
        <polyline points="20 12 20 22 4 22 4 12" />
        <rect x="2" y="7" width="20" height="5" />
        <line x1="12" y1="22" x2="12" y2="7" />
        <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
        <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" {...common} aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function TabIcon({ kind }: { kind: string }) {
  const common = { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (kind) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      );
    case 'memories':
      return (
        <svg {...common}>
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      );
    case 'story':
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'wrapped':
      return (
        <svg {...common}>
          <polyline points="20 12 20 22 4 22 4 12" />
          <rect x="2" y="7" width="20" height="5" />
          <line x1="12" y1="22" x2="12" y2="7" />
          <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
          <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
        </svg>
      );
    case 'timeline':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case 'activity':
      return (
        <svg {...common}>
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    case 'members':
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default:
      return null;
  }
}

/** Chevron used by the tab-bar scroll arrows (matches the TabIcon stroke style). */
function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direction === 'left' ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
    </svg>
  );
}

type CollectionTab = { href: string; label: string; icon: string; exact?: boolean };

/**
 * YouTube-style horizontal tab bar: a scrollable pill row flanked by left/right
 * chevron arrows that fade in whenever the tabs overflow their container. The
 * active tab always scrolls back into view when the section changes.
 */
function CollectionTabs({ pathname, tabs }: { pathname: string; tabs: CollectionTab[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    setCanScrollLeft(track.scrollLeft > 1);
    setCanScrollRight(track.scrollLeft < maxScroll - 1);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    updateArrows();
    track.addEventListener('scroll', updateArrows, { passive: true });
    const observer = new ResizeObserver(updateArrows);
    observer.observe(track);
    window.addEventListener('resize', updateArrows);
    return () => {
      track.removeEventListener('scroll', updateArrows);
      observer.disconnect();
      window.removeEventListener('resize', updateArrows);
    };
  }, [updateArrows, tabs.length]);

  // Keep the active section pill visible when navigating between tabs.
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    activeTabRef.current?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [pathname, tabs.length]);

  const scrollByPage = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * Math.max(track.clientWidth * 0.75, 160), behavior: 'smooth' });
  };

  return (
    <nav
      className={`collab-tabs-shell${canScrollLeft ? ' can-scroll-left' : ''}${canScrollRight ? ' can-scroll-right' : ''}`}
      aria-label="Collection sections"
    >
      <button
        type="button"
        className="collab-tab-arrow collab-tab-arrow-left"
        aria-label="Scroll tabs left"
        disabled={!canScrollLeft}
        onClick={() => scrollByPage(-1)}
      >
        <ChevronIcon direction="left" />
      </button>
      <div className="collab-tabs" ref={trackRef}>
        {tabs.map((tab) => {
          const active = tab.exact
            ? pathname === tab.href
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              ref={active ? activeTabRef : undefined}
              href={tab.href}
              className={`collab-tab${active ? ' collab-tab-active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <TabIcon kind={tab.icon} />
              {tab.label}
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        className="collab-tab-arrow collab-tab-arrow-right"
        aria-label="Scroll tabs right"
        disabled={!canScrollRight}
        onClick={() => scrollByPage(1)}
      >
        <ChevronIcon direction="right" />
      </button>
    </nav>
  );
}

export function CollectionChrome({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const { data, error, refreshError, refetch } = useCollectionHeader(id);
  useRefreshWhileVisible(refetch, 25000);
  const title = data?.title || 'Collection';
  const categoryName = categoryLabel(data?.category, data?.categoryLabel) || 'Collection';
  const bannerSrc = data ? collectionBannerSrc(data.coverImageUrl, data.category, id, 960) : null;
  const members = data?.members;
  const count = data?.memberCount ?? members?.length ?? 0;
  const stats = data
    ? { memories: data.memoryCount, stories: data.storyCount, wrapped: data.wrappedCount }
    : undefined;

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);
  const tabs: Array<{ href: string; label: string; icon: string; exact?: boolean }> = [
    { href: `/collection/${id}`, label: 'Overview', icon: 'home', exact: true },
    { href: `/collection/${id}/memories`, label: 'Memories', icon: 'memories' },
    { href: `/collection/${id}/story`, label: 'Story', icon: 'story' },
    { href: `/collection/${id}/wrapped`, label: 'Wrapped', icon: 'wrapped' },
    { href: `/collection/${id}/timeline`, label: 'Timeline', icon: 'timeline' },
    { href: `/collection/${id}/activity`, label: 'Activity', icon: 'activity' },
    { href: `/collection/${id}/members`, label: 'Members', icon: 'members' },
  ];

  return (
    <div className="collab-page">
      <header className="collab-header">
        <div className="collab-topbar">
          <Link href="/collections" className="collab-topbar-back" aria-label="Back to Collections">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <div className="collab-topbar-title">
            <span className="collab-topbar-heart" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </span>
            <span className="collab-topbar-copy">
              <span className="collab-topbar-name">{title}</span>
              <span className="collab-topbar-kind">{categoryName} Collection</span>
            </span>
          </div>
          <div className="collab-topbar-actions">
            <Link href={`/collection/${id}/settings`} className="collab-topbar-icon" aria-label="Collection settings">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </Link>
            <div className="collab-topbar-menu" ref={menuRef}>
              <button
                type="button"
                className="collab-topbar-icon"
                aria-label="More collection actions"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.7" />
                  <circle cx="12" cy="12" r="1.7" />
                  <circle cx="19" cy="12" r="1.7" />
                </svg>
              </button>
              {menuOpen && (
                <div className="collab-topbar-menu-list" role="menu">
                  <Link role="menuitem" href={`/collection/${id}/invite`} onClick={() => setMenuOpen(false)}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <line x1="19" y1="8" x2="19" y2="14" />
                      <line x1="22" y1="11" x2="16" y2="11" />
                    </svg>
                    Invite
                  </Link>
                  <Link role="menuitem" href={`/collection/${id}/members`} onClick={() => setMenuOpen(false)}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    Members
                  </Link>
                  <Link role="menuitem" href={`/collection/${id}/activity`} onClick={() => setMenuOpen(false)}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                    Activity
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={`collab-hero${bannerSrc ? ' collab-hero-photo' : ''}`}>
          {bannerSrc ? (
            <img src={bannerSrc} alt="" className="collab-hero-image" decoding="async" fetchPriority="high" />
          ) : (
            <CollectionCoverArt iconSize={34} />
          )}
          <span className="collab-hero-scrim" aria-hidden="true" />
          {categoryName && (
            <span className="collab-hero-badge">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
              {categoryName}
            </span>
          )}
          <div className="collab-hero-identity">
            <h1 className="collab-hero-title">{title}</h1>
            <div className="collab-members" aria-label={memberLabel(count)}>
              {(members || []).slice(0, 3).map((m) => (
                <span key={m.userId} className="collab-avatar" title={m.displayName}>
                  {m.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.avatarUrl} alt="" />
                  ) : (
                    (m.displayName || '?').slice(0, 1).toUpperCase()
                  )}
                </span>
              ))}
              <span className="collab-member-count">{memberLabel(count)}</span>
            </div>
          </div>
          {stats && (
            <div className="collab-hero-foot">
              <p className="collab-hero-counts">
                <span><StatIcon kind="memories" /> {stats.memories} {stats.memories === 1 ? 'memory' : 'memories'}</span>
                <span><StatIcon kind="stories" /> {stats.stories} {stats.stories === 1 ? 'story' : 'stories'}</span>
                <span><StatIcon kind="wrapped" /> {stats.wrapped} wrapped</span>
              </p>
              <Link href={`/collection/${id}/memories`} className="collab-hero-more" aria-label="Open memories">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
            </div>
          )}
        </div>

        {stats && (
          <ul className="collab-stat-grid" aria-label="Collection stats">
            <li>
              <StatIcon kind="memories" />
              <strong>{stats.memories}</strong>
              <span>Memories</span>
            </li>
            <li>
              <StatIcon kind="stories" />
              <strong>{stats.stories}</strong>
              <span>Story</span>
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <strong>{stats.wrapped}</strong>
              <span>Wrapped</span>
            </li>
            <li>
              <StatIcon kind="members" />
              <strong>{count}</strong>
              <span>Members</span>
            </li>
          </ul>
        )}
      </header>
      <CollectionTabs pathname={pathname} tabs={tabs} />
      {refreshError && (
        <p role="status">Couldn’t refresh. Showing saved collection. <button type="button" className="btn btn-secondary" onClick={refetch}>Retry</button></p>
      )}
      {error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : (
        children
      )}
    </div>
  );
}
