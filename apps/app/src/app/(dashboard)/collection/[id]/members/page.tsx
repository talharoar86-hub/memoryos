'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useCollectionMembers, invalidateCache } from '@/hooks/useData';
import { apiClient } from '@memoryos/api-client';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export default function CollectionMembersPage() {
  const params = useParams();
  const id = params.id as string;
  const { data, loading, error, refetch } = useCollectionMembers(id);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);


  const currentRole = data?.currentRole;
  const members = data?.data || [];

  async function remove(userId: string) {
    setBusy(userId);
    try {
      await apiClient.removeCollectionMember(id, userId);
      invalidateCache(`collection:${id}`);
      invalidateCache(`members:collection:${id}`);
      refetch();
      setToast('Member removed');
    } catch (e: any) {
      setToast(e.message || 'Could not remove member');
    } finally {
      setBusy(null);
    }
  }

  async function leave() {
    setBusy('leave');
    try {
      await apiClient.leaveCollection(id);
      invalidateCache(`collection:${id}`);
      invalidateCache(`members:collection:${id}`);
      invalidateCache('collections:list');
      invalidateCache('home');
      window.location.href = '/collections';
    } catch (e: any) {
      setToast(e.message || 'Could not leave');
      setBusy(null);
    }
  }

  return (
    <section className="collab-section">
        <h2>Members</h2>
        {loading && !data ? (
          <LoadingState variant="list" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : (
        <>
        <ul className="collab-member-list">
          {members.map((m) => (
            <li key={m.id} className="collab-member-row">
              <span className="collab-avatar">{(m.displayName || '?').slice(0, 1)}</span>
              <div>
                <strong>{m.displayName}</strong>
                <span className="collab-role">{m.role === 'MEMBER' ? 'Contributor' : m.role}</span>
              </div>
              {currentRole === 'OWNER' && m.role !== 'OWNER' && (
                <>
                  <label>
                    Role
                    <select aria-label={`Role for ${m.displayName}`} defaultValue={m.role === 'MEMBER' ? 'CONTRIBUTOR' : m.role} onChange={(event) => {
                      void apiClient.changeMemberRole(id, m.userId, event.target.value).then(() => { refetch(); setToast('Role updated'); });
                    }}>
                      <option value="EDITOR">Editor</option>
                      <option value="CONTRIBUTOR">Contributor</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  </label>
                  <a href={`/collection/${id}/requests/new?recipientId=${m.userId}`}>Request contribution</a>
                  <button className="btn btn-secondary" type="button" onClick={() => {
                    if (window.confirm(`${m.displayName} will lose access immediately. What they wrote stays with their name.`)) {
                      void apiClient.transferOwnership(id, m.userId).then(() => setToast('Transfer sent. They need to confirm.'));
                    }
                  }}>Transfer ownership</button>
                  <button className="btn btn-secondary" disabled={busy === m.userId} onClick={() => {
                    if (window.confirm(`${m.displayName} loses access immediately. Their contributions stay attributed.`)) remove(m.userId);
                  }}>
                    Remove
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        {currentRole === 'OWNER' && (
          <a className="btn btn-primary" href={`/collection/${id}/invite`}>Invite</a>
        )}
        {currentRole && currentRole !== 'OWNER' && (
          <button className="btn btn-secondary" onClick={() => {
            if (window.confirm('You will lose access. Contributions you wrote stay attributed to you.')) leave();
          }} disabled={busy === 'leave'}>Leave collection</button>
        )}
        {toast && <p role="status">{toast}</p>}
        </>
        )}
      </section>
  );
}
