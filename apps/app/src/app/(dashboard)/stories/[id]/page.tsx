'use client';

import React from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useStory } from '@/hooks/useData';
import { safeReturnTo, withReturnTo } from '@/lib/returnTo';
import { LoadingState } from '@/components/LoadingState';
import { EmptyState } from '@/components/EmptyState';
import { StoriesEmptyIllustration } from '@/components/empty-states/StoriesEmptyIllustration';

/**
 * LEGACY COMPATIBILITY REDIRECT — /stories/:id
 *
 * The canonical Story Reader is /collection/:collectionId/story/:storyId.
 * This route only exists so old bookmarks / links keep working: it resolves
 * the story's collection via the authorized API (server-side access control),
 * then redirects into the collection route. It is NOT a product surface.
 */
export default function LegacyStoryRedirectPage() {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const id = params.id as string;
    const { data: story, loading, error } = useStory(id);

    React.useEffect(() => {
        if (story?.relationshipId) {
            const rt = searchParams?.get('returnTo');
            const base = `/collection/${story.relationshipId}/story/${id}`;
            const target = rt ? withReturnTo(base, safeReturnTo(rt, `/collection/${story.relationshipId}/story`)) : base;
            router.replace(target);
        }
    }, [story?.relationshipId, id, router, searchParams]);

    if (!loading && (error || !story)) {
        return (
            <div className="story-reader-page">
                <EmptyState
                    icon={<StoriesEmptyIllustration />}
                    title={error?.status === 403 ? 'Access denied' : 'Story not found'}
                    description={error?.status === 403 ? "You don't have permission to view this story." : 'This story may have been removed or you don\u2019t have access to it.'}
                    actionLabel="Back to Collections"
                    onAction={() => router.replace('/collections')}
                />
            </div>
        );
    }

    return <LoadingState variant="full" />;
}
