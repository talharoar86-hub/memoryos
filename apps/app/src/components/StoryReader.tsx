'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useReturnTo, withReturnTo } from '@/lib/returnTo';
import { useStory, useStoryChapters, useGenerateWrapped, useMemoryCollections, useStoryPerspectives, useStoryMedia, useStorySourceMemories, useCollectionHeader } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { StoriesEmptyIllustration } from '@/components/empty-states/StoriesEmptyIllustration';
import { StoryContributions } from '@/components/StoryContributions';
import { SuggestChange } from '@/components/story/SuggestChange';
import { MemoryDiscussion } from '@/components/memory/detail/MemoryDiscussion';
import { apiClient } from '@memoryos/api-client';
import { relocateStoryInListCaches } from '@/lib/storyListCache';

function formatDate(dateStr: string | null): string {
    if (!dateStr) return 'Unknown date';
    try {
        return new Date(dateStr).toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    } catch {
        return dateStr;
    }
}

// Split a chapter's narrative into readable paragraphs. Prefers blank-line
// separated paragraphs; falls back to single newlines. Never fabricates content.
function toParagraphs(text: string | null | undefined): string[] {
    if (!text) return [];
    const normalized = text.replace(/\r\n/g, '\n').trim();
    if (!normalized) return [];
    const byBlank = normalized.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    if (byBlank.length > 1) return byBlank;
    return normalized.split(/\n+/).map((p) => p.trim()).filter(Boolean);
}

// Approximate reading time from word count (~200 wpm), min 1 minute.
function readingMinutes(text: string | null | undefined): number {
    const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
}

type GalleryKind = 'image' | 'video' | 'audio' | 'file';

type GalleryItem = {
    id: string;
    url: string;
    mimeType?: string | null;
    category?: string | null;
};

function galleryKind(item: { category?: string | null; mimeType?: string | null }): GalleryKind {
    const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
    if (kind.includes('image')) return 'image';
    if (kind.includes('audio') || kind.includes('voice')) return 'audio';
    if (kind.includes('video')) return 'video';
    return 'file';
}

function galleryLabel(kind: GalleryKind): string {
    switch (kind) {
        case 'image':
            return 'Photo';
        case 'video':
            return 'Video';
        case 'audio':
            return 'Voice note';
        case 'file':
            return 'File';
        default: {
            const unreachable: never = kind;
            return unreachable;
        }
    }
}

function orderGallery(items: GalleryItem[]): GalleryItem[] {
    const rank: Record<GalleryKind, number> = { image: 0, video: 1, audio: 2, file: 3 };
    return items
        .map((item, index) => ({ item, index, rank: rank[galleryKind(item)] }))
        .sort((a, b) => a.rank - b.rank || a.index - b.index)
        .map((entry) => entry.item);
}

function gallerySummary(items: GalleryItem[]): string {
    const counts: Record<GalleryKind, number> = { image: 0, video: 0, audio: 0, file: 0 };
    for (const item of items) counts[galleryKind(item)] += 1;
    const parts = [
        counts.image > 0 ? `${counts.image} ${counts.image === 1 ? 'photo' : 'photos'}` : '',
        counts.video > 0 ? `${counts.video} ${counts.video === 1 ? 'video' : 'videos'}` : '',
        counts.audio > 0 ? `${counts.audio} ${counts.audio === 1 ? 'voice note' : 'voice notes'}` : '',
        counts.file > 0 ? `${counts.file} ${counts.file === 1 ? 'file' : 'files'}` : '',
    ].filter(Boolean);
    return parts.join(' · ');
}

function ChapterGallery({ media }: { media: GalleryItem[] }) {
    const ordered = React.useMemo(() => orderGallery(media), [media]);
    const [index, setIndex] = React.useState(0);
    const [open, setOpen] = React.useState(false);
    const safeIndex = ordered.length === 0 ? 0 : Math.min(index, ordered.length - 1);
    const current = ordered[safeIndex];

    React.useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
            if (event.key === 'ArrowRight') setIndex((value) => Math.min(ordered.length - 1, value + 1));
            if (event.key === 'ArrowLeft') setIndex((value) => Math.max(0, value - 1));
        };
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener('keydown', onKey);
        };
    }, [open, ordered.length]);

    if (!current) return null;

    const kind = galleryKind(current);
    const multiple = ordered.length > 1;

    function step(delta: number) {
        setIndex((value) => {
            const next = value + delta;
            if (next < 0) return 0;
            if (next > ordered.length - 1) return ordered.length - 1;
            return next;
        });
    }

    const lightbox = open && typeof document !== 'undefined'
        ? createPortal(
            <div className="story-gallery-lightbox" role="dialog" aria-modal="true" aria-label="Chapter media" onClick={() => setOpen(false)}>
                <button type="button" className="story-gallery-lightbox-close" onClick={() => setOpen(false)} aria-label="Close">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                </button>
                <div className="story-gallery-lightbox-stage" onClick={(event) => event.stopPropagation()}>
                    {kind === 'image' ? (
                        <AuthorizedMedia
                            url={current.url}
                            mimeType={current.mimeType}
                            category={current.category}
                            alt=""
                            className="story-gallery-lightbox-media"
                            interactive={false}
                            pending="skeleton"
                            imageLoading="eager"
                        />
                    ) : (
                        <AuthorizedMedia
                            url={current.url}
                            mimeType={current.mimeType}
                            category={current.category}
                            alt={galleryLabel(kind)}
                            className="story-gallery-lightbox-media"
                            pending="skeleton"
                        />
                    )}
                </div>
                {multiple && (
                    <div className="story-gallery-lightbox-nav">
                        <button type="button" onClick={(event) => { event.stopPropagation(); step(-1); }} disabled={safeIndex === 0} aria-label="Previous media">Previous</button>
                        <span>{safeIndex + 1} / {ordered.length}</span>
                        <button type="button" onClick={(event) => { event.stopPropagation(); step(1); }} disabled={safeIndex === ordered.length - 1} aria-label="Next media">Next</button>
                    </div>
                )}
            </div>,
            document.body,
        )
        : null;

    return (
        <section className="story-detail-card story-gallery">
            <div className="story-detail-card-head">
                <h3>Moments</h3>
                <span>{gallerySummary(ordered)}</span>
            </div>
            <div className="story-gallery-hero">
                <button type="button" className="story-gallery-hero-hit" onClick={() => setOpen(true)} aria-label={kind === 'image' ? 'Open photo' : `Play ${galleryLabel(kind).toLowerCase()}`}>
                    {kind === 'image' ? (
                        <AuthorizedMedia
                            url={current.url}
                            mimeType={current.mimeType}
                            category={current.category}
                            alt=""
                            className="story-gallery-hero-media"
                            interactive={false}
                            pending="skeleton"
                            imageLoading="eager"
                        />
                    ) : (
                        <span className="story-gallery-play">
                            <span className="story-gallery-play-icon" aria-hidden="true" />
                            {galleryLabel(kind)}
                        </span>
                    )}
                </button>
                {multiple && (
                    <>
                        <button type="button" className="story-gallery-nav story-gallery-nav-prev" onClick={() => step(-1)} disabled={safeIndex === 0} aria-label="Previous moment">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
                        </button>
                        <button type="button" className="story-gallery-nav story-gallery-nav-next" onClick={() => step(1)} disabled={safeIndex === ordered.length - 1} aria-label="Next moment">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                        </button>
                    </>
                )}
                <span className="story-gallery-count">{safeIndex + 1} / {ordered.length}</span>
            </div>
            {multiple && (
                <div className="story-gallery-rail">
                    {ordered.map((item, itemIndex) => {
                        const itemKind = galleryKind(item);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className={`story-gallery-thumb${itemIndex === safeIndex ? ' is-active' : ''}`}
                                onClick={() => { setIndex(itemIndex); setOpen(true); }}
                                aria-label={itemKind === 'image' ? `Open photo ${itemIndex + 1}` : `Open ${galleryLabel(itemKind).toLowerCase()} ${itemIndex + 1}`}
                            >
                                {itemKind === 'image' ? (
                                    <AuthorizedMedia
                                        url={item.url}
                                        mimeType={item.mimeType}
                                        category={item.category}
                                        alt=""
                                        className="story-gallery-thumb-media"
                                        interactive={false}
                                        pending="skeleton"
                                        imageLoading="lazy"
                                    />
                                ) : (
                                    <span className="story-gallery-thumb-kind">{galleryLabel(itemKind)}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
            {lightbox}
        </section>
    );
}

/**
 * Collection-scoped Story Reader.
 *
 * `storyId` is the story to read. `collectionId` is the collection context the
 * reader was opened in (collectionId === relationshipId). When provided we
 * enforce that the story belongs to that collection — a story from another
 * collection is never rendered here (no cross-collection leakage).
 *
 * Navigation stays inside the collection:
 *  - Back      → /collection/:collectionId/story (unless a validated returnTo exists)
 *  - Open Memory → /memories/:id?returnTo=/collection/:collectionId/story/:storyId
 *  - View Wrapped → /collection/:collectionId/wrapped/:wrappedId
 */
export function StoryReader({ storyId, collectionId }: { storyId: string; collectionId?: string }) {
    const router = useRouter();
    const id = storyId;
    const { data: story, loading: storyLoading, error: storyError, refetch: refetchStory } = useStory(id);
    const { data: chaptersData, loading: chaptersLoading, refetch: refetchChapters } = useStoryChapters(id);
    const { data: storyPerspectives } = useStoryPerspectives(id);
    const { data: storyMedia } = useStoryMedia(id);
    const { data: sourceMemories } = useStorySourceMemories(id);
    const { data: collectionsData } = useMemoryCollections();
    const [currentChapter, setCurrentChapter] = React.useState(0);
    const [showToc, setShowToc] = React.useState(false);
    const [phase, setPhase] = React.useState<'cover' | 'reading' | 'ending'>('cover');
    const [savedChapter, setSavedChapter] = React.useState<number | null>(null);
    const [preview, setPreview] = React.useState(false);
    const [previewBusy, setPreviewBusy] = React.useState<string | null>(null);
    const { generate: generateWrapped, loading: generatingWrapped } = useGenerateWrapped();

    // Collection this reader is scoped to. Prefer the explicit route context,
    // fall back to the story's own collection once it loads.
    const resolvedCollectionId = collectionId || story?.relationshipId || null;
    const { data: collectionHeader } = useCollectionHeader(resolvedCollectionId || '');
    const storyHome = resolvedCollectionId ? `/collection/${resolvedCollectionId}/story` : '/collections';
    const readerPath = resolvedCollectionId ? `/collection/${resolvedCollectionId}/story/${id}` : `/stories/${id}`;

    const chapters = chaptersData?.data || story?.chapters || [];
    const hasChapters = chapters.length > 0;
    const chapter = chapters[Math.min(currentChapter, Math.max(chapters.length - 1, 0))];

    React.useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        setPreview(params.get('preview') === '1');
        const raw = params.get('chapter');
        if (raw == null) return;
        const index = Number(raw);
        if (!Number.isInteger(index) || index < 0) return;
        setCurrentChapter(index);
        setPhase('reading');
    }, [id]);

    React.useEffect(() => {
        try {
            const raw = localStorage.getItem(`memoryos_story_read:${id}`);
            if (!raw) return;
            const parsed = JSON.parse(raw) as { chapter?: number };
            if (typeof parsed.chapter === 'number' && parsed.chapter >= 0) setSavedChapter(parsed.chapter);
        } catch {
            /* progress is optional */
        }
    }, [id]);

    React.useEffect(() => {
        if (phase !== 'reading' || !hasChapters) return;
        try {
            localStorage.setItem(`memoryos_story_read:${id}`, JSON.stringify({ chapter: currentChapter }));
        } catch {
            /* storage may be unavailable */
        }
    }, [phase, hasChapters, id, currentChapter]);

    const collection = collectionsData?.data?.find(c => c.id === story?.sourceImportId) || null;

    // Ownership guard: the story must belong to this collection context.
    const ownershipMismatch = !!collectionId && !!story && story.relationshipId !== collectionId;

    const loading = storyLoading || chaptersLoading;
    const error = storyError;

    const refetch = React.useCallback(() => {
        refetchStory();
        refetchChapters();
    }, [refetchStory, refetchChapters]);

    // Return to the originating context when a validated returnTo exists, else
    // the collection's Story tab (never a global stories destination).
    const backTo = useReturnTo(storyHome);
    const handleBack = () => {
        router.push(backTo);
    };

    const handlePrev = () => {
        if (currentChapter > 0) {
            setCurrentChapter(currentChapter - 1);
        }
    };

    const handleNext = () => {
        if (currentChapter < chapters.length - 1) {
            setCurrentChapter(currentChapter + 1);
            return;
        }
        setPhase('ending');
    };

    const startReading = () => {
        if (savedChapter != null && savedChapter > 0 && savedChapter < chapters.length) {
            setCurrentChapter(savedChapter);
        } else {
            setCurrentChapter(0);
        }
        setPhase('reading');
    };

    const handleShare = async () => {
        if (!story) return;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: story.title,
                    text: `Read "${story.title}" on MemoryOS`,
                });
            } catch {
                /* dismissed */
            }
        } else {
            const url = window.location.href;
            try {
                await navigator.clipboard.writeText(url);
            } catch {
                /* clipboard unavailable */
            }
        }
    };

    const handleViewWrapped = async () => {
        if (!story || generatingWrapped) return;
        if (!story.sourceImportId) return;
        try {
            const result = await generateWrapped(story.relationshipId, story.sourceImportId);
            if (result?.wrappedId) {
                router.push(withReturnTo(`/collection/${story.relationshipId}/wrapped/${result.wrappedId}`, readerPath));
            }
        } catch {
            return;
        }
    };

    const handleViewCollection = () => {
        // collectionId === relationshipId — route to the real collection home.
        if (story?.relationshipId) {
            router.push(`/collection/${story.relationshipId}`);
        }
    };

    // Open a source memory, preserving Story Reader context so Back returns here.
    const openMemory = (memoryId: string) => {
        router.push(withReturnTo(`/memories/${memoryId}`, readerPath));
    };

    if (loading) {
        return (
            <div className="story-reader-page">
                <div className="story-reader-header">
                    <button className="story-reader-back" onClick={handleBack}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 12H5" />
                            <path d="M12 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <span className="story-reader-header-title">Loading...</span>
                </div>
                <div className="story-reader-content">
                    <div className="story-reader-loading">
                        <div className="story-reader-loading-cover" />
                        <div className="story-reader-loading-lines">
                            <div className="skeleton skeleton-line skeleton-line-short" />
                            <div className="skeleton skeleton-line" />
                            <div className="skeleton skeleton-line skeleton-line-medium" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error || ownershipMismatch) {
        const notFound = ownershipMismatch || error?.status === 404;
        const forbidden = !ownershipMismatch && error?.status === 403;
        if (notFound || forbidden) {
            return (
                <div className="story-reader-page">
                    <div className="story-reader-header">
                        <button className="story-reader-back" onClick={handleBack}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 12H5" />
                                <path d="M12 19l-7-7 7-7" />
                            </svg>
                        </button>
                    </div>
                    <EmptyState
                        icon={<StoriesEmptyIllustration />}
                        title={forbidden ? 'Access denied' : 'Story not found'}
                        description={forbidden ? "You don't have permission to view this story." : "This story isn't part of this collection, or it may have been removed."}
                        actionLabel="Back to Story"
                        onAction={handleBack}
                    />
                </div>
            );
        }

        return (
            <div className="story-reader-page">
                <div className="story-reader-header">
                    <button className="story-reader-back" onClick={handleBack}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 12H5" />
                            <path d="M12 19l-7-7 7-7" />
                        </svg>
                    </button>
                </div>
                <ErrorState message={error?.message || 'Something went wrong.'} onRetry={refetch} />
            </div>
        );
    }

    if (!story) {
        return (
            <div className="story-reader-page">
                <div className="story-reader-header">
                    <button className="story-reader-back" onClick={handleBack}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M19 12H5" />
                            <path d="M12 19l-7-7 7-7" />
                        </svg>
                    </button>
                </div>
                <EmptyState
                    icon={<StoriesEmptyIllustration />}
                    title="Story not found"
                    description="This story may have been removed or you don't have access to it."
                    actionLabel="Back to Story"
                    onAction={handleBack}
                />
            </div>
        );
    }

    const memoryCount = collection?.keptMemoryCount || collection?.memoryCount || collectionHeader?.memoryCount || 0;
    const collectionLabel = collectionHeader?.title
        || (collection ? `${formatDate(collection.date)} · ${collection.source}` : '');

    return (
        <div className={`story-reader-page story-reader-phase-${hasChapters ? phase : 'empty'}`}>
            <div className="story-reader-header">
                <button className="story-reader-back" onClick={handleBack}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5" />
                        <path d="M12 19l-7-7 7-7" />
                    </svg>
                </button>
                <span className="story-reader-header-title">{story.title}</span>
                <div className="story-reader-header-actions">
                    {hasChapters && (
                        <button
                            className={`story-reader-action ${showToc ? 'story-reader-action-active' : ''}`}
                            onClick={() => setShowToc(!showToc)}
                            aria-label="Chapters"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="8" y1="6" x2="21" y2="6" />
                                <line x1="8" y1="12" x2="21" y2="12" />
                                <line x1="8" y1="18" x2="21" y2="18" />
                                <line x1="3" y1="6" x2="3.01" y2="6" />
                                <line x1="3" y1="12" x2="3.01" y2="12" />
                                <line x1="3" y1="18" x2="3.01" y2="18" />
                            </svg>
                        </button>
                    )}
                    <button className="story-reader-action" onClick={handleShare} aria-label="Share">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                    </button>
                </div>
            </div>
            {story.publication === 'ARCHIVED' && resolvedCollectionId && (
                <div className="story-preview-bar story-archive-bar" role="region" aria-label="Archived story">
                    <p>This story is in Archive. Restore it to show the card on the Story tab.</p>
                    <div>
                        <button type="button" className="btn btn-secondary" onClick={() => router.push(`/collection/${resolvedCollectionId}/story?tab=archive`)}>Back</button>
                        <button type="button" className="btn btn-primary" disabled={!!previewBusy} onClick={() => {
                            setPreviewBusy('restore');
                            void apiClient.unarchiveStory(id).then(() => {
                                relocateStoryInListCaches(resolvedCollectionId, { ...story, publication: 'CURRENT', archivedAt: null }, false);
                                router.push(`/collection/${resolvedCollectionId}/story`);
                            }).catch(() => setPreviewBusy(null));
                        }}>{previewBusy === 'restore' ? 'Restoring…' : 'Restore'}</button>
                    </div>
                </div>
            )}
            {(preview || story.publication === 'DRAFT') && story.publication !== 'ARCHIVED' && resolvedCollectionId && (
                <div className="story-preview-bar" role="region" aria-label="Draft preview">
                    <p>This is a draft. The current story is unchanged.</p>
                    <div>
                        <button type="button" className="btn btn-secondary" disabled={!!previewBusy} onClick={() => router.push(`/collection/${resolvedCollectionId}/story/${id}/edit`)}>Back to Edit</button>
                        <button type="button" className="btn btn-primary" disabled={!!previewBusy} onClick={() => {
                            setPreviewBusy('save');
                            void apiClient.publishStoryDraft(id).then(() => router.push(`/collection/${resolvedCollectionId}/story/${id}`)).catch(() => setPreviewBusy(null));
                        }}>{previewBusy === 'save' ? 'Saving…' : 'Save version'}</button>
                        <button type="button" className="btn btn-secondary" disabled={!!previewBusy} onClick={() => {
                            setPreviewBusy('discard');
                            void apiClient.discardStoryDraft(id).then((result) => router.push(`/collection/${resolvedCollectionId}/story/${result.currentId || id}`)).catch(() => setPreviewBusy(null));
                        }}>Discard</button>
                    </div>
                </div>
            )}

            <div className="story-reader-content">
                {story.status && story.status !== 'READY' && (
                    <div className={`story-reader-status-banner story-reader-status-${story.status.toLowerCase()}`}>
                        {story.status === 'GENERATING' && 'Writing this story. Chapters appear as they finish.'}
                        {story.status === 'PARTIAL' && 'Some chapters are still incomplete. You can read the rest.'}
                        {story.status === 'FAILED' && 'This story could not be finished.'}
                    </div>
                )}
                {!hasChapters ? (
                    <div className="story-reader-no-chapters">
                        <div className="story-reader-cover">
                            <div className="story-reader-cover-inner">
                                <span className="story-reader-chapter-count">Our Story</span>
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="story-reader-title">{story.title}</h2>
                        <div className="story-reader-meta">
                            <span className="story-reader-meta-item">{collectionLabel}</span>
                            <span className="story-reader-meta-separator">·</span>
                            <span className="story-reader-meta-item">{memoryCount} memories</span>
                        </div>
                        <p className="story-reader-body">
                            This story doesn&apos;t have chapters yet. Check back soon to read the full narrative.
                        </p>
                    </div>
                ) : phase === 'cover' ? (
                    <div className={`story-reader-intro${story.coverImageUrl ? '' : ' story-reader-intro-plain'}`}>
                        {story.coverImageUrl && (
                            <AuthorizedMedia
                                url={story.coverImageUrl}
                                alt=""
                                className="story-reader-intro-cover"
                                interactive={false}
                                pending="skeleton"
                                imageLoading="eager"
                            />
                        )}
                        {collectionLabel && <p className="story-reader-kicker">{collectionLabel}</p>}
                        <h2 className="story-reader-title">{story.title}</h2>
                        {story.subtitle && <p className="story-reader-body">{story.subtitle}</p>}
                        <p className="story-reader-intro-stats">
                            {chapters.length} {chapters.length === 1 ? 'chapter' : 'chapters'}
                            {memoryCount > 0 ? ` · ${memoryCount} ${memoryCount === 1 ? 'memory' : 'memories'}` : ''}
                        </p>
                        {savedChapter != null && savedChapter > 0 && chapters.length > 0 && (
                            <p className="story-reader-progress-note">
                                Chapter {Math.min(savedChapter + 1, chapters.length)} of {chapters.length}
                                {' · '}
                                {Math.round(((Math.min(savedChapter, chapters.length - 1) + 1) / chapters.length) * 100)}%
                            </p>
                        )}
                        <button type="button" className="btn btn-primary story-reader-start" onClick={startReading}>
                            {savedChapter != null && savedChapter > 0 ? 'Continue Reading' : 'Start Reading'}
                        </button>
                    </div>
                ) : phase === 'ending' ? (
                    <div className="story-reader-ending">
                        <p className="story-reader-kicker">The end</p>
                        <h2 className="story-reader-title">{story.title}</h2>
                        {story.ending?.paragraph ? <p className="story-reader-body">{story.ending.paragraph}</p> : <p className="story-reader-body">You have read every chapter in this version.</p>}
                        {story.ending?.quote && <p className="story-reader-body">“{story.ending.quote}”</p>}
                        {story.ending?.mediaUrl && (
                            <AuthorizedMedia url={story.ending.mediaUrl} alt="" className="story-reader-intro-cover" interactive={false} pending="skeleton" />
                        )}
                        <div className="story-reader-ending-actions">
                            <button type="button" className="btn btn-primary" onClick={handleBack}>Back to story</button>
                            <button type="button" className="btn btn-secondary" onClick={() => { setCurrentChapter(0); setPhase('reading'); }}>Read again</button>
                            <button type="button" className="btn btn-secondary" onClick={() => router.push(`/studio/create?sourceType=STORY&sourceId=${encodeURIComponent(story.id)}`)}>Send to Studio</button>
                        </div>
                    </div>
                ) : (
                    <div className="story-reader-chapter-wrapper">
                        {showToc && (
                            <div className="story-reader-toc" role="dialog" aria-modal="true" aria-label="Chapters">
                                <div className="story-reader-toc-header">
                                    <span className="story-reader-toc-title">Chapters</span>
                                    <button className="story-reader-toc-close" onClick={() => setShowToc(false)}>
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="18" y1="6" x2="6" y2="18" />
                                            <line x1="6" y1="6" x2="18" y2="18" />
                                        </svg>
                                    </button>
                                </div>
                                <div className="story-reader-toc-list">
                                    {chapters.map((ch, index) => {
                                        const srcCount = Array.isArray(ch.memoryIds) ? ch.memoryIds.length : 0;
                                        const mins = readingMinutes(ch.narrative || ch.description);
                                        return (
                                        <button
                                            key={ch.id}
                                            className={`story-reader-toc-item ${index === currentChapter ? 'story-reader-toc-item-active' : ''}`}
                                            onClick={() => {
                                                setCurrentChapter(index);
                                                setPhase('reading');
                                                setShowToc(false);
                                            }}
                                        >
                                            <span className="story-reader-toc-number">
                                                {String(index + 1).padStart(2, '0')}
                                            </span>
                                            <span className="story-reader-toc-text">
                                                {ch.title}
                                                <span className="story-reader-toc-meta">{mins} min read · {srcCount} {srcCount === 1 ? 'memory' : 'memories'}</span>
                                            </span>
                                        </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        <div className="story-reader-chapter">
                            <div className="story-reader-chapter-header">
                                <span className="story-reader-chapter-number">
                                    Chapter {String(currentChapter + 1).padStart(2, '0')}
                                </span>
                                <h2 className="story-reader-chapter-title">{chapter.title}</h2>
                            </div>
                            <div className="story-reader-chapter-body">
                                {(() => {
                                    const chapterMemoryIds = Array.isArray(chapter.memoryIds) ? chapter.memoryIds : [];
                                    const paragraphs = toParagraphs(chapter.narrative || chapter.description);
                                    const mediaGroups = (storyMedia?.data || [])
                                        .filter((g) => chapterMemoryIds.includes(g.memoryId));
                                    const flatMedia = mediaGroups.flatMap((g) => g.media);
                                    const mediaById = new Map(flatMedia.map((item) => [item.id, item]));
                                    const explicitOrder = Array.isArray(chapter.mediaIds) ? chapter.mediaIds : [];
                                    const orderedMedia = explicitOrder.length
                                        ? explicitOrder.flatMap((mediaId) => {
                                            const item = mediaById.get(mediaId);
                                            return item ? [item] : [];
                                        })
                                        : flatMedia;
                                    const hero = chapter.heroKind === 'none'
                                        ? null
                                        : (chapter.heroMediaId ? mediaById.get(chapter.heroMediaId) || null : null);
                                    const chapterMedia = hero ? orderedMedia.filter((item) => item.id !== hero.id) : orderedMedia;
                                    const coverFor = (memoryId: string) => {
                                        const group = mediaGroups.find((g) => g.memoryId === memoryId);
                                        return group?.media.find((item) => galleryKind(item) === 'image') || null;
                                    };
                                    const chapterPerspectives = (storyPerspectives?.data || [])
                                        .filter((p) => chapterMemoryIds.includes(p.memoryId));
                                    const chapterSources = (sourceMemories?.data || [])
                                        .filter((m) => chapterMemoryIds.includes(m.id));

                                    return (
                                        <>
                                            {/* Source badges — all counts are real, from the current collection. */}
                                            <div className="story-reader-source-badges">
                                                <span className="story-reader-source-badge">Created from {chapterMemoryIds.length} {chapterMemoryIds.length === 1 ? 'memory' : 'memories'}</span>
                                                {chapterMedia.length > 0 && (
                                                    <span className="story-reader-source-badge">{gallerySummary(chapterMedia)}</span>
                                                )}
                                                {chapterPerspectives.length > 0 && (
                                                    <span className="story-reader-source-badge">{chapterPerspectives.length} {chapterPerspectives.length === 1 ? 'perspective' : 'perspectives'}</span>
                                                )}
                                            </div>

                                            {/* Optional chapter intro / setup. */}
                                            {hero && (
                                                <AuthorizedMedia
                                                    url={hero.url}
                                                    mimeType={hero.mimeType}
                                                    category={hero.category}
                                                    alt=""
                                                    className="story-reader-intro-cover"
                                                    interactive={false}
                                                    pending="skeleton"
                                                />
                                            )}
                                            {chapter.summary && (
                                                <p className="story-reader-chapter-intro">{chapter.summary}</p>
                                            )}

                                            {/* The narrative — real multi-paragraph prose. */}
                                            <div className="story-prose">
                                                {paragraphs.length > 0 ? (
                                                    paragraphs.map((para, i) => (
                                                        <p key={i} className="story-reader-chapter-text">{para}</p>
                                                    ))
                                                ) : (
                                                    <p className="story-reader-chapter-text story-reader-chapter-text-muted">
                                                        This chapter is still being written.
                                                    </p>
                                                )}
                                            </div>

                                            {chapterMedia.length > 0 && (
                                                <ChapterGallery key={chapter.id} media={chapterMedia} />
                                            )}

                                            {/* MEMORY perspectives — "my side of this moment". A Memory Collaboration
                                                object surfaced here for context; distinct from Story Contributions below. */}
                                            {chapterPerspectives.length > 0 && (
                                                <div className="story-detail-card story-reader-perspectives">
                                                    <div className="story-detail-card-head">
                                                        <h3>Perspectives</h3>
                                                    </div>
                                                    {chapterPerspectives.map((p) => (
                                                        <div key={p.id} className="story-reader-perspective">
                                                            <div className="story-reader-perspective-author">
                                                                {p.isYou ? 'Your side' : `${p.displayName}'s side`}
                                                            </div>
                                                            <p className="story-reader-perspective-body">{p.body}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Source memory highlights — Open Memory keeps Story context. */}
                                            {chapterSources.length > 0 && (
                                                <section className="story-detail-card story-reader-sources">
                                                    <div className="story-detail-card-head">
                                                        <h3>Memories</h3>
                                                        <span>{chapterSources.length} {chapterSources.length === 1 ? 'memory' : 'memories'}</span>
                                                    </div>
                                                    <div className="story-memory-rail">
                                                        {chapterSources.map((m) => {
                                                            const cover = coverFor(m.id);
                                                            return (
                                                                <button
                                                                    key={m.id}
                                                                    type="button"
                                                                    className="story-memory-card"
                                                                    onClick={() => openMemory(m.id)}
                                                                >
                                                                    <span className="story-memory-cover">
                                                                        {cover ? (
                                                                            <AuthorizedMedia
                                                                                url={cover.url}
                                                                                mimeType={cover.mimeType}
                                                                                category={cover.category}
                                                                                alt=""
                                                                                className="story-memory-cover-img"
                                                                                interactive={false}
                                                                                pending="skeleton"
                                                                                imageLoading="lazy"
                                                                            />
                                                                        ) : (
                                                                            <span className="story-memory-cover-empty">Memory</span>
                                                                        )}
                                                                    </span>
                                                                    <span className="story-memory-body">
                                                                        <span className="story-memory-date">{formatDate(m.date)}</span>
                                                                        <span className="story-memory-title">{m.title}</span>
                                                                        {m.snippet && <span className="story-memory-snippet">{m.snippet}</span>}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </section>
                                            )}

                                            {/* STORY contributions — "what I want added/emphasized in this chapter".
                                                A separate Story Collaboration layer with its own Add to Story action. */}
                                            <StoryContributions storyId={id} chapterId={chapter.id} sources={chapterSources} />
                                            {story.relationshipId && (
                                              <SuggestChange storyId={id} chapterId={chapter.id} collectionId={story.relationshipId} />
                                            )}
                                            <MemoryDiscussion memoryId={id} parentType="CHAPTER" parentId={chapter.id} collectionId={story.relationshipId} />
                                        </>
                                    );
                                })()}
                            </div>
                            <div className="story-reader-chapter-footer">
                                <MemoryDiscussion memoryId={id} parentType="STORY" parentId={id} collectionId={story.relationshipId} />
                                <div className="story-reader-progress">
                                    <div className="story-reader-progress-bar">
                                        <div
                                            className="story-reader-progress-fill"
                                            style={{ width: `${((currentChapter + 1) / chapters.length) * 100}%` }}
                                        />
                                    </div>
                                    <span className="story-reader-progress-text">
                                        {currentChapter + 1} / {chapters.length}
                                    </span>
                                </div>
                                <div className="story-reader-nav">
                                    <button
                                        className="story-reader-nav-btn"
                                        onClick={handlePrev}
                                        disabled={currentChapter === 0}
                                    >
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M19 12H5" />
                                            <path d="M12 19l-7-7 7-7" />
                                        </svg>
                                        Previous
                                    </button>
                                    <button
                                        className="story-reader-nav-btn"
                                        onClick={handleNext}
                                    >
                                        {currentChapter === chapters.length - 1 ? 'Finish Story' : 'Next'}
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M5 12h14" />
                                            <path d="M12 5l7 7-7 7" />
                                        </svg>
                                    </button>
                                </div>
                                {currentChapter === chapters.length - 1 && (
                                    <button className="btn btn-primary story-reader-wrapped-cta" onClick={handleViewWrapped} disabled={generatingWrapped}>
                                        {generatingWrapped ? 'Preparing Your Wrapped...' : 'View Wrapped'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {story.relationshipId && (
                <div className="story-reader-collection-bar">
                    <div className="story-reader-collection-info">
                        <span className="story-reader-collection-label">From:</span>
                        <span className="story-reader-collection-value">{collectionLabel}</span>
                        {memoryCount > 0 && (
                            <>
                                <span className="story-reader-collection-separator">·</span>
                                <span className="story-reader-collection-count">{memoryCount} memories</span>
                            </>
                        )}
                    </div>
                    <button className="story-reader-collection-link" onClick={handleViewCollection}>
                        View Collection
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
}
