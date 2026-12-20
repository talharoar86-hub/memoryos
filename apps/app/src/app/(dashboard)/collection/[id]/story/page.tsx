'use client';

import { useParams } from 'next/navigation';
import { CollectionStoryHome } from '@/components/story/CollectionStoryHome';

export default function CollectionStoryPage() {
  const params = useParams();
  const id = params.id as string;
  return <CollectionStoryHome collectionId={id} />;
}
