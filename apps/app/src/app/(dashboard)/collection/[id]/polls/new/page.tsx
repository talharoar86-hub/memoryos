'use client';

import { useEffect } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';

export default function NewPollPage() {
  const params = useParams();
  const router = useRouter();
  const search = useSearchParams();
  const id = params.id as string;

  useEffect(() => {
    const query = new URLSearchParams();
    const memoryId = search.get('memoryId');
    const storyId = search.get('storyId');
    if (memoryId) query.set('memoryId', memoryId);
    if (storyId) query.set('storyId', storyId);
    query.set('newPoll', '1');
    router.replace(`/collection/${id}?${query.toString()}`);
  }, [id, router, search]);

  return null;
}