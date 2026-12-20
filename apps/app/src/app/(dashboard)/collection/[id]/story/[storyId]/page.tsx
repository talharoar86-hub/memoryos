'use client';

import { useParams } from 'next/navigation';
import { StoryReader } from '@/components/StoryReader';

/**
 * Canonical, collection-scoped Story Reader:
 *   /collection/:id/story/:storyId
 *
 * The reader enforces that the story belongs to collection :id (no
 * cross-collection access) and keeps all navigation inside the collection.
 */
export default function CollectionStoryReaderPage() {
    const params = useParams();
    const id = params.id as string;
    const storyId = params.storyId as string;
    return <StoryReader storyId={storyId} collectionId={id} />;
}
