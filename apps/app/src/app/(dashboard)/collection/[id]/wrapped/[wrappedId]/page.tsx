'use client';

import { useParams } from 'next/navigation';
import { WrappedReader } from '@/components/WrappedReader';

/**
 * Canonical, collection-scoped Wrapped detail:
 *   /collection/:id/wrapped/:wrappedId
 *
 * Enforces that the Wrapped belongs to collection :id (no cross-collection
 * access) and keeps navigation inside the collection.
 */
export default function CollectionWrappedDetailPage() {
    const params = useParams();
    const id = params.id as string;
    const wrappedId = params.wrappedId as string;
    return <WrappedReader wrappedId={wrappedId} collectionId={id} />;
}
