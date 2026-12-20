'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useCollection, invalidateCache } from '@/hooks/useData';
import { apiClient } from '@memoryos/api-client';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export default function InvitePage() {
  const params = useParams();
  const id = params.id as string;
  const { data, loading, error, refetch } = useCollection(id);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [role, setRole] = useState('CONTRIBUTOR');
  const [note, setNote] = useState('');


  const invite = data?.invite;

  async function create() {
    setBusy(true);
    try {
      const created = await apiClient.createCollectionInvite(id, { role, note });
      setInviteUrl(created.inviteUrl);
      setStatus(created.status);
      invalidateCache(`collection:${id}`);
      refetch();
    } catch (e: any) {
      setStatus(e.message || 'Could not create invite');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const url = inviteUrl || (invite && data ? `${window.location.origin}/invite/` : '');
    const value = inviteUrl;
    if (!value) {
      await create();
      return;
    }
    await navigator.clipboard.writeText(value);
    setCopied(true);
  }

  async function share() {
    const value = inviteUrl;
    if (!value) return;
    if (navigator.share) {
      await navigator.share({ title: 'Join our story', url: value });
    } else {
      await copy();
    }
  }

  async function revoke() {
    if (!invite?.id) return;
    setBusy(true);
    try {
      await apiClient.revokeCollectionInvite(id, invite.id);
      setInviteUrl(null);
      invalidateCache(`collection:${id}`);
      refetch();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="collab-section collab-invite">
        <h2>Invite to Our Story</h2>
        {loading && !data ? (
          <LoadingState variant="list" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : (
        <>
        <p>Bring someone into this story and build it together. This collection is not public.</p>
        <label>Role
          <select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Invite role">
            <option value="EDITOR">Editor — can publish the story and invite if allowed</option>
            <option value="CONTRIBUTOR">Contributor — adds their own side and suggestions</option>
            <option value="VIEWER">Viewer — can view, and comment or vote only if you allow it</option>
          </select>
        </label>
        <label>Note
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={280} aria-label="Invite note" />
        </label>
        <button className="btn btn-primary" onClick={inviteUrl ? copy : create} disabled={busy}>
          {copied ? 'Invite link copied' : inviteUrl ? 'Copy Invite Link' : 'Create Invite Link'}
        </button>
        {inviteUrl && (
          <button className="btn btn-secondary" onClick={share}>Share Invite Link</button>
        )}
        <p className="collab-invite-status">
          Invite status: {status || invite?.status || 'no invite'}
          {(!invite || invite.status === 'PENDING' || status === 'PENDING') && inviteUrl ? ' — Waiting for your partner…' : ''}
        </p>
        {invite?.status === 'PENDING' && invite.id && (
          <button className="btn btn-secondary" onClick={revoke} disabled={busy}>Revoke invite</button>
        )}
        </>
        )}
      </section>
  );
}
