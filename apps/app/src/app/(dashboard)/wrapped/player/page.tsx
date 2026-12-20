'use client';

import { useRouter } from 'next/navigation';
import { useWrapped } from '@/hooks/useData';
import { EmptyState } from '@/components/EmptyState';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { WrappedEmptyIllustration } from '@/components/empty-states/WrappedEmptyIllustration';

type Slide = {
    title: string;
    subtitle?: string;
    value?: string | number;
    label?: string;
    highlight?: boolean;
};

export default function WrappedPlayerPage() {
    const router = useRouter();
    const { data: wrapped, loading, error, refetch } = useWrapped();

    const handleClose = () => {
        router.push('/collections');
    };

    const handleShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'My MemoryOS Wrapped',
                    text: `Check out my ${new Date().getFullYear()} Wrapped on MemoryOS!`,
                });
            } catch {
                console.log('Share cancelled');
            }
        } else {
            navigator.clipboard.writeText(`Check out my ${new Date().getFullYear()} Wrapped on MemoryOS!`);
        }
    };

    const handleCreateStudio = () => {
        router.push('/studio?sourceType=WRAPPED&sourceId=latest');
    };

    if (loading) {
        return (
            <div className="wrapped-player-page">
                <div className="wrapped-player-header">
                    <button className="wrapped-player-close" onClick={handleClose}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>
                <div className="wrapped-player-content">
                    <LoadingState variant="full" />
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="wrapped-player-page">
                <div className="wrapped-player-header">
                    <button className="wrapped-player-close" onClick={handleClose}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>
                <ErrorState message={error.message} onRetry={refetch} />
            </div>
        );
    }

    if (!wrapped || wrapped.status !== 'READY' || !wrapped.data) {
        return (
            <div className="wrapped-player-page">
                <div className="wrapped-player-header">
                    <button className="wrapped-player-close" onClick={handleClose}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>
                <div className="wrapped-player-empty">
                    <EmptyState
                        icon={<WrappedEmptyIllustration />}
                        title="No Wrapped yet"
                        description="Your year in review — the moments, messages and memories that made it special."
                        actionLabel="Create Wrapped"
                        onAction={() => router.push('/studio')}
                    />
                </div>
            </div>
        );
    }

    const year = new Date().getFullYear();
    const slides: Slide[] = wrapped.data.slides?.length
        ? wrapped.data.slides.map((slide, index) => ({
            title: slide.title,
            subtitle: slide.description || undefined,
            value: typeof slide.stats?.messageCount === 'number' ? slide.stats.messageCount : undefined,
            label: index === 0 ? 'Wrapped' : undefined,
            highlight: index === 0,
        }))
        : [
            { title: `Our ${year}`, subtitle: 'Wrapped', highlight: true },
            { title: wrapped.data.messageCount.toString(), label: 'messages', highlight: true },
            { title: wrapped.data.activeDays.toString(), label: 'active days', highlight: true },
            { title: wrapped.data.longestConversation.toString(), label: 'longest conversation', highlight: false },
            { title: wrapped.data.topEmojis?.slice(0, 3).join(' ') || '😊', label: 'top emojis', highlight: false },
            ...(wrapped.data.highlights || []).slice(0, 2).map((h, i) => ({
                title: `Highlight ${i + 1}`,
                subtitle: h,
                highlight: false,
            })),
            { title: "That's our year.", subtitle: 'Thanks for keeping these memories.', highlight: true },
        ];

    return (
        <div className="wrapped-player-page">
            <div className="wrapped-player-header">
                <button className="wrapped-player-close" onClick={handleClose}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                </button>
                <span className="wrapped-player-counter">1 / {slides.length}</span>
            </div>
            <div className="wrapped-player-slides">
                {slides.map((slide, index) => (
                    <div
                        key={index}
                        className={`wrapped-player-slide ${slide.highlight ? 'wrapped-player-slide-highlight' : ''}`}
                    >
                        <div className="wrapped-player-slide-content">
                            {slide.value && (
                                <span className="wrapped-player-slide-value">{slide.value}</span>
                            )}
                            <h2 className="wrapped-player-slide-title">{slide.title}</h2>
                            {slide.subtitle && (
                                <p className="wrapped-player-slide-subtitle">{slide.subtitle}</p>
                            )}
                            {slide.label && (
                                <span className="wrapped-player-slide-label">{slide.label}</span>
                            )}
                        </div>
                    </div>
                ))}
            </div>
            <div className="wrapped-player-footer">
                <div className="wrapped-player-dots">
                    {slides.map((_, index) => (
                        <span key={index} className={`wrapped-player-dot ${index === 0 ? 'wrapped-player-dot-active' : ''}`} />
                    ))}
                </div>
                <button className="wrapped-player-share" onClick={handleShare}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                    </svg>
                    Share Wrapped
                </button>
                <button className="wrapped-player-create" onClick={handleCreateStudio}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H1a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V1a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06-.06A1.65 1.65 0 0 0 15.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                    Create
                </button>
            </div>
        </div>
    );
}

