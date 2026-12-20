'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiClient } from '@memoryos/api-client';

export default function SuggestionPage() {
  const params = useParams();
  const id = params.id as string;
  const suggestionId = params.suggestionId as string;
  const [data, setData] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.getStorySuggestion(suggestionId).then(setData).catch((e: { message?: string }) => setError(e.message || 'You no longer have access to this collection.'));
  }, [suggestionId]);

  if (error) return <section className="collab-section"><p>{error}</p></section>;
  if (!data) return <section className="collab-section"><p>Loading…</p></section>;
  const suggestion = data.suggestion;

  return (
    <section className="collab-section">
      <Link href={`/collection/${id}/story/${suggestion.storyId}`}>Back to story</Link>
      <h1>Suggestion {suggestion.status.toLowerCase()}</h1>
      <p>{suggestion.suggestionType}</p>
      {data.conflict && <p>The story changed since this suggestion was made. Review it before accepting.</p>}
      {data.chapter && <p>Current chapter: {data.chapter.title}</p>}
      <pre>{JSON.stringify(suggestion.payload, null, 2)}</pre>
      {suggestion.status === 'REJECTED' && <p>This suggestion wasn’t applied. {suggestion.reason || ''}</p>}
      {data.canReview && suggestion.status === 'PENDING' && (
        <>
          <label>Reason if you reject
            <input value={reason} onChange={(event) => setReason(event.target.value)} aria-label="Rejection reason" />
          </label>
          <button type="button" className="btn btn-primary" onClick={() => void apiClient.decideStorySuggestion(suggestionId, 'accept').then(() => apiClient.getStorySuggestion(suggestionId).then(setData)).catch((e: { message?: string; code?: string }) => setError(e.code === 'VERSION_CONFLICT' ? 'This suggestion is based on an older version of the story.' : (e.message || 'Could not apply')))}>Accept</button>
          <button type="button" className="btn btn-secondary" onClick={() => void apiClient.decideStorySuggestion(suggestionId, 'reject', reason).then(() => apiClient.getStorySuggestion(suggestionId).then(setData))}>Reject</button>
        </>
      )}
    </section>
  );
}
