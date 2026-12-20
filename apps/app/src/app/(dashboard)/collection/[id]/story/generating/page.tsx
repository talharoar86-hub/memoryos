'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@memoryos/api-client';
import { invalidateCache } from '@/hooks/useData';

const LINES = [
  'Reading the memories in this collection.',
  'Writing the chapters from those memories.',
  'Saving this as a new version.',
];

const inflight = new Set<string>();

export default function StoryGeneratingPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const collectionId = params.id as string;
  const source = searchParams.get('source');
  const started = useRef(false);
  const [line, setLine] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setLine((current) => (current + 1) % LINES.length), 2200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const key = `${collectionId}:${source || ''}`;
    if (started.current || inflight.has(key)) return;
    started.current = true;
    inflight.add(key);
    void apiClient.generateStory(collectionId, source).then((result) => {
      invalidateCache(`stories:collection:${collectionId}`);
      if (!result?.id) {
        inflight.delete(key);
        setError('Add a few memories to this collection, then try again.');
        return;
      }
      router.replace(`/collection/${collectionId}/story/${result.id}`);
    }).catch(() => {
      inflight.delete(key);
      setError('A new version could not be written. The current story is unchanged.');
    });
  }, [collectionId, router, source]);

  return (
    <section className="story-generating" aria-live="polite">
      <div className={`story-generating-mark${error ? ' is-failed' : ''}`} aria-hidden="true">
        <span />
      </div>
      <h1>{error ? 'This version was not created' : 'Writing a new version'}</h1>
      <p>{error || LINES[line]}</p>
      {error ? (
        <button type="button" className="btn btn-primary" onClick={() => router.push(`/collection/${collectionId}/story`)}>
          Back to story
        </button>
      ) : (
        <p className="story-generating-note">This screen stays here until the story is ready.</p>
      )}
    </section>
  );
}
