'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiClient, type Story, type StoryMediaItem } from '@memoryos/api-client';
import {
  useArchivedCollectionStories,
  useCollectionHeader,
  useCollectionStories,
  useRefreshWhileVisible,
  useStoryChapters,
  useStoryMedia,
} from '@/hooks/useData';
import { relocateStoryInListCaches } from '@/lib/storyListCache';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { withReturnTo } from '@/lib/returnTo';

interface StoryGroup {
  key: string;
  versions: Story[];
  current: Story;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function isVideo(item: StoryMediaItem): boolean {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  return kind.includes('video');
}

function groupStories(stories: Story[]): StoryGroup[] {
  const groups = new Map<string, Story[]>();
  for (const story of stories) {
    const key = story.sourceImportId || `collection:${story.relationshipId}`;
    const list = groups.get(key) ?? [];
    list.push(story);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([key, versions]) => {
      const sorted = [...versions].sort((a, b) => {
        const byVersion = (b.version ?? 0) - (a.version ?? 0);
        if (byVersion !== 0) return byVersion;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      const current = sorted.find((story) => story.publication === 'CURRENT') ?? sorted[0];
      return { key, versions: sorted, current };
    })
    .sort((a, b) => new Date(b.current.createdAt).getTime() - new Date(a.current.createdAt).getTime());
}

function countLabel(groups: StoryGroup[]): string {
  if (groups.length === 1 && groups[0].versions.length > 1) {
    return `1 Story · ${groups[0].versions.length} Versions`;
  }
  if (groups.length === 1) return '1 Story';
  return `${groups.length} Stories`;
}

export function CollectionStoryHome({ collectionId }: { collectionId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: header } = useCollectionHeader(collectionId);
  const { data: stories, loading, error, refreshError, refetch } = useCollectionStories(collectionId);
  const { data: archivedStories, loading: archivedLoading, refetch: refetchArchived } = useArchivedCollectionStories(collectionId);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [tab, setTab] = useState<'story' | 'archive'>(searchParams.get('tab') === 'archive' ? 'archive' : 'story');
  const [arrivedId, setArrivedId] = useState<string | null>(null);
  const [pulseId, setPulseId] = useState<string | null>(null);
  const restoringRef = useRef(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [savedChapter, setSavedChapter] = useState<number | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const groups = useMemo(() => groupStories(stories ?? []), [stories]);
  const selected = groups.find((group) => group.key === selectedKey) ?? groups[0] ?? null;
  const arrived = arrivedId ? (stories ?? []).find((story) => story.id === arrivedId) ?? null : null;
  const current = arrived ?? selected?.current ?? null;

  const { data: chaptersData } = useStoryChapters(current?.id ?? '');
  const { data: mediaData } = useStoryMedia(current?.id ?? '');

  const chapters = chaptersData?.data ?? current?.chapters ?? [];
  const media = useMemo(() => (mediaData?.data ?? []).flatMap((group) => group.media), [mediaData]);

  const coverUrl = current?.coverImageUrl || media.find((item) => !isVideo(item))?.url || media[0]?.url || header?.coverImageUrl || null;
  const memoryCount = current?.sourceMemoryCount || header?.memoryCount || 0;
  const homePath = `/collection/${collectionId}/story`;

  const refreshLists = useCallback(() => {
    if (restoringRef.current) return;
    refetch();
    refetchArchived();
  }, [refetch, refetchArchived]);
  useRefreshWhileVisible(refreshLists, 8000);

  useEffect(() => {
    const timer = window.setTimeout(() => refreshLists(), 400);
    return () => window.clearTimeout(timer);
  }, [refreshLists]);

  useEffect(() => {
    setTab(searchParams.get('tab') === 'archive' ? 'archive' : 'story');
  }, [searchParams]);

  useEffect(() => {
    if (!pulseId) return;
    const timer = window.setTimeout(() => setPulseId(null), 2400);
    return () => window.clearTimeout(timer);
  }, [pulseId]);

  useEffect(() => {
    if (!arrivedId || selected?.current.id !== arrivedId) return;
    setArrivedId(null);
  }, [arrivedId, selected]);

  useEffect(() => {
    if (!stories?.some((story) => story.status === 'GENERATING')) return;
    const timer = window.setInterval(() => refetch(), 4000);
    return () => window.clearInterval(timer);
  }, [stories, refetch]);

  const selectTab = (next: 'story' | 'archive') => {
    setTab(next);
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'archive') params.set('tab', 'archive');
    else params.delete('tab');
    const qs = params.toString();
    router.replace(qs ? `${homePath}?${qs}` : homePath, { scroll: false });
  };

  useEffect(() => {
    if (!versionsOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setVersionsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [versionsOpen]);

  useEffect(() => {
    if (!current) return;
    try {
      const raw = localStorage.getItem(`memoryos_story_read:${current.id}`);
      if (!raw) {
        setSavedChapter(null);
        return;
      }
      const parsed = JSON.parse(raw) as { chapter?: number };
      setSavedChapter(typeof parsed.chapter === 'number' ? parsed.chapter : null);
    } catch {
      setSavedChapter(null);
    }
  }, [current?.id]);

  const openReader = (storyId: string, chapter?: number) => {
    const path = chapter == null
      ? `/collection/${collectionId}/story/${storyId}`
      : `/collection/${collectionId}/story/${storyId}?chapter=${chapter}`;
    router.push(withReturnTo(path, homePath));
  };

  const openGenerating = (sourceImportId?: string | null) => {
    setMenuOpen(false);
    const params = new URLSearchParams();
    if (sourceImportId) params.set('source', sourceImportId);
    const qs = params.toString();
    router.push(`/collection/${collectionId}/story/generating${qs ? `?${qs}` : ''}`);
  };

  const shareStory = async () => {
    if (!current) return;
    setMenuOpen(false);
    const url = `${window.location.origin}/collection/${collectionId}/story/${current.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: current.title, url });
      } catch {
        /* dismissed */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      setGenError('Sharing is not available in this browser.');
    }
  };

  const archived = archivedStories ?? [];

  const restoreArchived = async (storyId: string) => {
    const story = archived.find((item) => item.id === storyId);
    if (!story) return;
    setRestoringId(storyId);
    setGenError(null);
    restoringRef.current = true;
    relocateStoryInListCaches(collectionId, story, false);
    setArrivedId(storyId);
    setPulseId(storyId);
    selectTab('story');
    try {
      await apiClient.unarchiveStory(storyId);
      refetch();
      refetchArchived();
    } catch {
      relocateStoryInListCaches(collectionId, story, true);
      setArrivedId(null);
      setPulseId(null);
      selectTab('archive');
      setGenError('Could not restore this story. It is still archived.');
    } finally {
      restoringRef.current = false;
      setRestoringId(null);
    }
  };

  if (tab !== 'archive' && loading && !stories) return <LoadingState variant="cards" count={2} />;
  if (tab !== 'archive' && error && !stories) return <ErrorState message="This story could not be loaded." onRetry={refetch} />;

  const tabs = (
    <div className="cmem-tabs story-home-tabs" role="tablist" aria-label="Story">
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'story'}
        className={`cmem-tab${tab === 'story' ? ' cmem-tab-on' : ''}`}
        onClick={() => selectTab('story')}
      >
        Story
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === 'archive'}
        className={`cmem-tab${tab === 'archive' ? ' cmem-tab-on' : ''}`}
        onClick={() => selectTab('archive')}
      >
        Archive
      </button>
    </div>
  );

  if (tab === 'archive') {
    return (
      <section className="story-home">
        {tabs}
        {genError && <p className="story-home-alert" role="alert">{genError}</p>}
        {archivedLoading && archivedStories == null ? (
          <LoadingState variant="cards" count={2} />
        ) : archived.length === 0 ? (
          <div className="story-archive-empty">
            <ArchiveEmptyIllustration />
            <h2>Nothing archived</h2>
            <p>Archived stories show up here. Restore one to put it back on the Story tab.</p>
          </div>
        ) : (
          <ArchivedStories
            stories={archived}
            restoringId={restoringId}
            onRead={(storyId) => openReader(storyId)}
            onRestore={(storyId) => void restoreArchived(storyId)}
          />
        )}
      </section>
    );
  }

  if (!selected || !current) {
    return (
      <section className="story-home story-home-empty">
        {tabs}
        <p className="story-home-kicker">{header?.title || 'This collection'}</p>
        <h2>Turn your memories into a story</h2>
        <p>Bring your favorite moments together into a story you can keep and share.</p>
        {(header?.memoryCount || header?.memberCount) ? (
          <p className="story-home-empty-stats">
            {header?.memoryCount ? `${header.memoryCount} ${header.memoryCount === 1 ? 'memory' : 'memories'}` : ''}
            {header?.memoryCount && header.memberCount ? ' · ' : ''}
            {header?.memberCount ? `${header.memberCount} ${header.memberCount === 1 ? 'person' : 'people'}` : ''}
          </p>
        ) : null}
        {genError && <p className="story-home-alert" role="alert">{genError}</p>}
        <button type="button" className="btn btn-primary story-home-primary" onClick={() => openGenerating()}>
          Create Story
        </button>
        <p className="story-home-note">A story is written from the memories already in this collection.</p>
      </section>
    );
  }

  const continueLabel = savedChapter != null && chapters.length > 0
    ? `Continue · Chapter ${Math.min(savedChapter + 1, chapters.length)} of ${chapters.length}`
    : null;
  const updated = formatDate(current.createdAt);
  const writing = current.status === 'GENERATING';

  return (
    <div className="story-home">
      {tabs}
      <p className="story-home-count">{countLabel(groups)}</p>
      {groups.length > 1 && (
        <div className="story-home-switcher" role="tablist" aria-label="Stories">
          {groups.map((group) => (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={group.key === selected.key}
              className={`story-home-switch ${group.key === selected.key ? 'story-home-switch-active' : ''}`}
              onClick={() => { setArrivedId(null); setSelectedKey(group.key); }}
            >
              {group.current.title}
            </button>
          ))}
        </div>
      )}

      <article className={`story-home-hero${pulseId === current.id ? ' story-home-hero-arrived' : ''}`}>
        <div className="story-home-cover">
          {coverUrl ? (
            <AuthorizedMedia
              url={coverUrl}
              alt=""
              className="story-home-cover-media"
              interactive={false}
              pending="skeleton"
              imageLoading="eager"
            />
          ) : (
            <div className="story-home-cover-plain" aria-hidden="true" />
          )}
        </div>
        <div className="story-home-hero-copy">
          <p className="story-home-kicker">{header?.title || 'This collection'}</p>
          <h2>{current.title}</h2>
          <p className="story-home-meta">
            {chapters.length > 0 ? `${chapters.length} ${chapters.length === 1 ? 'chapter' : 'chapters'}` : 'Chapters forming'}
            {memoryCount > 0 ? ` · ${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'}` : ''}
            {media.length > 0 ? ` · ${media.length} media` : ''}
            {updated ? ` · ${updated}` : ''}
          </p>
          {current.status && current.status !== 'READY' && (
            <p className="story-home-status" role="status">
              {current.status === 'GENERATING' && 'Writing this story from your memories.'}
              {current.status === 'PARTIAL' && 'Part of this story is ready. Some chapters are still incomplete.'}
              {current.status === 'FAILED' && 'This version could not be finished.'}
            </p>
          )}
          <div className="story-home-actions">
            <button type="button" className="btn btn-primary story-home-primary" onClick={() => openReader(current.id)} disabled={writing && chapters.length === 0}>
              {continueLabel || 'Read Story'}
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="story-home-more"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Story actions"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </button>
            {menuOpen && (
              <StoryActionMenu anchor={menuButtonRef.current} onClose={() => setMenuOpen(false)}>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); router.push(withReturnTo(`/collection/${collectionId}/story/${current.id}/edit`, homePath)); }}>
                  <MenuIcon><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></MenuIcon>
                  Edit Story
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); openReader(current.id); }}>
                  <MenuIcon><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></MenuIcon>
                  Read Story
                </button>
                <button type="button" role="menuitem" onClick={() => void shareStory()}>
                  <MenuIcon><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5 15.4 17.5" /><path d="M15.4 6.5 8.6 10.5" /></MenuIcon>
                  Share
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); router.push(`/studio/create?sourceType=STORY&sourceId=${encodeURIComponent(current.id)}`); }}>
                  <MenuIcon><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></MenuIcon>
                  Send to Studio
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setVersionsOpen(true); }}>
                  <MenuIcon><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></MenuIcon>
                  Version history
                </button>
              </StoryActionMenu>
            )}
          </div>
          <button type="button" className="btn btn-secondary story-home-version" disabled={writing} onClick={() => openGenerating(current.sourceImportId)}>
            Generate new version
          </button>
        </div>
      </article>

      {genError && <p className="story-home-alert" role="alert">{genError}</p>}
      {refreshError && (
        <p className="story-home-alert" role="status">
          Couldn’t refresh.
          <button type="button" onClick={refetch}>Retry</button>
        </p>
      )}

      {versionsOpen && selected && (
        <VersionHistoryModal
          title={current.title}
          versions={selected.versions}
          onClose={() => setVersionsOpen(false)}
          onRead={(storyId) => {
            setVersionsOpen(false);
            openReader(storyId);
          }}
        />
      )}
    </div>
  );
}

function ArchiveEmptyIllustration() {
  return (
    <svg className="story-archive-art" viewBox="0 0 160 120" fill="none" aria-hidden="true">
      <rect x="28" y="34" width="104" height="68" rx="14" fill="#FFF5F2" stroke="#E4E2DD" strokeWidth="1.5" />
      <path d="M28 52h104" stroke="#E4E2DD" strokeWidth="1.5" />
      <rect x="46" y="22" width="68" height="18" rx="8" fill="#fff" stroke="#E89AAE" strokeWidth="1.5" />
      <path d="M62 64h36" stroke="#3B1F38" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M68 74h24" stroke="#E89AAE" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="112" cy="78" r="14" fill="#fff" stroke="#3B1F38" strokeWidth="1.5" />
      <path d="M112 72v8M108 76h8" stroke="#3B1F38" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ArchivedStories({
  stories,
  restoringId,
  onRead,
  onRestore,
}: {
  stories: Story[];
  restoringId: string | null;
  onRead: (storyId: string) => void;
  onRestore: (storyId: string) => void;
}) {
  if (stories.length === 0) return null;
  return (
    <section className="story-archive" aria-label="Archived stories">
      <div className="story-archive-head">
        <h2>Archived</h2>
        <p>Restore a story to put its card back on the Story tab. Memories stay in this collection.</p>
      </div>
      <ul>
        {stories.map((story) => (
          <li key={story.id}>
            <button type="button" className="story-archive-main" onClick={() => onRead(story.id)}>
              <span className="story-archive-cover">
                {story.coverImageUrl ? (
                  <AuthorizedMedia url={story.coverImageUrl} alt="" className="story-archive-cover-media" interactive={false} pending="skeleton" />
                ) : <span aria-hidden="true" />}
              </span>
              <span>
                <strong>{story.title}</strong>
                <span>{formatDate(story.archivedAt || story.updatedAt || story.createdAt) || 'Archived'}</span>
              </span>
            </button>
            <button type="button" className="story-archive-restore" disabled={restoringId === story.id} onClick={() => onRestore(story.id)}>
              {restoringId === story.id ? 'Restoring…' : 'Restore'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MenuIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function StoryActionMenu({
  anchor,
  onClose,
  children,
}: {
  anchor: HTMLButtonElement | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const [box, setBox] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!anchor) return;
    const place = () => {
      const rect = anchor.getBoundingClientRect();
      const width = 248;
      const height = 312;
      const gap = 8;
      const below = rect.bottom + gap;
      const top = below + height > window.innerHeight - 12
        ? Math.max(12, rect.top - gap - height)
        : below;
      const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
      setBox({ top, left });
    };
    place();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [anchor, onClose]);

  if (!box) return null;

  return createPortal(
    <>
      <button type="button" className="story-home-menu-backdrop" aria-label="Close menu" onClick={onClose} />
      <div className="story-home-menu" role="menu" style={{ top: box.top, left: box.left }}>
        {children}
      </div>
    </>,
    document.body,
  );
}

function VersionHistoryModal({
  title,
  versions,
  onClose,
  onRead,
}: {
  title: string;
  versions: Story[];
  onClose: () => void;
  onRead: (storyId: string) => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div
      className="story-version-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="story-version-sheet" role="dialog" aria-modal="true" aria-labelledby="story-versions-heading">
        <div className="story-version-handle" aria-hidden="true" />
        <div className="story-version-head">
          <div>
            <p className="story-home-kicker">Revisions</p>
            <h2 id="story-versions-heading">Version history</h2>
            <p>{title}</p>
          </div>
          <button type="button" className="story-version-close" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <ol className="story-home-versions">
          {versions.map((version, index) => (
            <li key={version.id}>
              <div>
                <strong>Version {version.version || versions.length - index}</strong>
                <span>{index === 0 ? 'Current' : 'Previous'}</span>
              </div>
              <p>{formatDate(version.createdAt) || 'Saved'}</p>
              <button type="button" onClick={() => onRead(version.id)}>Read</button>
            </li>
          ))}
        </ol>
      </div>
    </div>,
    document.body,
  );
}
