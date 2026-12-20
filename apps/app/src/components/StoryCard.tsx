'use client';

import { Story } from '@memoryos/api-client';
import { MemoryCollection } from '@memoryos/api-client';

interface StoryCardProps {
    story: Story;
    relationshipName?: string;
    collection?: MemoryCollection | null;
    /** Optional badge, e.g. "Current" for the latest generation/version. */
    badge?: string;
    onOpen?: (story: Story) => void;
}

function formatDate(dateStr: string | null): string {
    if (!dateStr) return '';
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

export function StoryCard({ story, relationshipName, collection, badge, onOpen }: StoryCardProps) {
    const meta = (story.generationMetadata || {}) as { chapterCount?: number; sourceMemoryCount?: number };
    const chapterCount = story.chapterCount || story.chapters?.length || meta.chapterCount || 0;

    const collectionLabel = collection
        ? `${formatDate(collection.date)} · ${collection.source}`
        : relationshipName || 'A story of us';

    const memoryCount = collection?.keptMemoryCount || collection?.memoryCount || story.sourceMemoryCount || meta.sourceMemoryCount || 0;
    const versionLabel = story.version && story.version > 0 ? `V${story.version}` : null;
    const showStatus = story.status && story.status !== 'READY';

    function handleKeyDown(e: React.KeyboardEvent) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen?.(story);
        }
    }

    return (
        <div
            className="story-card"
            onClick={() => onOpen?.(story)}
            role="button"
            tabIndex={0}
            onKeyDown={handleKeyDown}
            aria-label={`Read story ${story.title}`}
        >
            <div className="story-card-cover">
                {story.coverImageUrl ? (
                    <img
                        src={story.coverImageUrl}
                        alt={story.title}
                        className="story-card-cover-image"
                    />
                ) : (
                    <>
                        <div className="story-card-cover-pattern" />
                        <div className="story-card-cover-content">
                            <div className="story-card-cover-chip">
                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                                </svg>
                            </div>
                            <span className="story-card-chapter-count">
                                {chapterCount > 0 ? `${chapterCount} chapter${chapterCount === 1 ? '' : 's'}` : 'Story'}
                            </span>
                        </div>
                    </>
                )}
            </div>

            <div className="story-card-body">
                <div className="story-card-badges">
                    {badge && <span className="story-card-badge">{badge}</span>}
                    {versionLabel && <span className="story-card-badge story-card-badge-version">{versionLabel}</span>}
                    {showStatus && <span className={`story-card-badge story-card-badge-status story-card-badge-${story.status!.toLowerCase()}`}>{story.status}</span>}
                </div>
                <h4 className="story-card-title">{story.title}</h4>
                <p className="story-card-subtitle">{collectionLabel}</p>
                <div className="story-card-footer">
                    <span className="story-card-meta">
                        {memoryCount > 0 && (
                            <span className="story-card-meta-item">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="story-card-meta-icon" aria-hidden="true">
                                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                    <circle cx="12" cy="13" r="4" />
                                </svg>
                                <span className="story-card-memory-count">{memoryCount} memor{memoryCount === 1 ? 'y' : 'ies'}</span>
                            </span>
                        )}
                        {memoryCount > 0 && chapterCount > 0 && <span className="story-card-separator">·</span>}
                        {chapterCount > 0 && (
                            <span className="story-card-meta-item">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="story-card-meta-icon" aria-hidden="true">
                                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                                </svg>
                                <span className="story-card-chapter-count-footer">{chapterCount} chapter{chapterCount === 1 ? '' : 's'}</span>
                            </span>
                        )}
                    </span>
                    <span className="story-card-open">
                        Read Story
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12h14" />
                            <path d="M12 5l7 7-7 7" />
                        </svg>
                    </span>
                </div>
            </div>
        </div>
    );
}
