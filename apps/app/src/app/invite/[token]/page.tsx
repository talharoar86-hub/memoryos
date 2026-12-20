'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useInvitePreview } from '@/hooks/useData';
import { apiClient } from '@memoryos/api-client';
import { useAuth } from '@clerk/nextjs';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export default function JoinInvitePage() {
  const params = useParams();
  const token = params.token as string;
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { data, loading, error, refetch } = useInvitePreview(token);
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  if (loading && !data) return <LoadingState variant="full" />;
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;
  if (!data) return null;

  const canJoin = data.status === 'PENDING';

  async function join() {
    if (!isSignedIn) {
      router.push(`/sign-in?redirect_url=${encodeURIComponent(`/invite/${token}`)}`);
      return;
    }
    setBusy(true);
    setJoinError(null);
    try {
      const result = await apiClient.acceptInvite(token);
      router.push(`/collection/${result.collectionId}`);
    } catch (e: any) {
      setJoinError(e.message || 'Could not join');
      setBusy(false);
    }
  }

  return (
    <div className="collab-page collab-join">
      {data.status === 'PENDING' ? (
        <>
          <p>You’ve been invited to join</p>
          <h1>{data.title}</h1>
          <p>by {data.inviterName}</p>
        </>
      ) : (
        <h1>This invite has expired or was revoked.</h1>
      )}
      <ul>
        <li>add your side of memories</li>
        <li>add photos</li>
        <li>build your story</li>
        <li>relive moments</li>
      </ul>
      {data.status !== 'PENDING' && <p>This invite has expired or was revoked.</p>}
      {data.status === 'PENDING' && data.role && <p>Role: {data.role}</p>}
      {data.permissions?.map((line) => <p key={line}>{line}</p>)}
      {joinError && <p role="alert">{joinError}</p>}
      <button className="btn btn-primary" onClick={join} disabled={!canJoin || busy}>
        {busy ? 'Joining…' : 'Join Our Story'}
      </button>
      <button className="btn btn-secondary" onClick={async () => {
        if (!isSignedIn) { router.push('/home'); return; }
        try { await apiClient.declineInvite(token); } catch { /* already invalid */ }
        router.push('/home');
      }}>Decline</button>
    </div>
  );
}
