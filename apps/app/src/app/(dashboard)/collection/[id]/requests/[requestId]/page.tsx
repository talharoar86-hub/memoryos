'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiClient } from '@memoryos/api-client';

export default function RequestDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const requestId = params.requestId as string;
  const [request, setRequest] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient.getContributionRequest(requestId).then(setRequest).catch((e: { message?: string }) => setError(e.message || 'You no longer have access to this collection.'));
  }, [requestId]);

  if (error) return <section className="collab-section"><p>{error}</p></section>;
  if (!request) return <section className="collab-section"><p>Loading…</p></section>;

  return (
    <section className="collab-section">
      <Link href={`/collection/${id}`}>Back to collection</Link>
      <h1>{request.prompt}</h1>
      <p>Status: {request.status}</p>
      {request.message && <p>{request.message}</p>}
      {request.unavailable && <p>This request is no longer available.</p>}
      {request.status === 'PENDING' && request.memoryId && (
        <Link className="btn btn-primary" href={`/memories/${request.memoryId}?requestId=${requestId}`}>Add your side</Link>
      )}
      {request.status === 'PENDING' && (
        <button type="button" className="btn btn-secondary" onClick={() => void apiClient.declineContributionRequest(requestId).then(setRequest)}>Decline</button>
      )}
      {request.status === 'COMPLETED' && request.memoryId && (
        <Link href={`/memories/${request.memoryId}`}>View contribution</Link>
      )}
    </section>
  );
}
