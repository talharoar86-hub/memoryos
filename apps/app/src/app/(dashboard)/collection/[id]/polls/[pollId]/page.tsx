'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@memoryos/api-client';

interface PollOption {
  id: string;
  label: string;
  count: number;
}

interface PollData {
  poll: {
    id: string;
    question: string;
    state: string;
    creatorId: string;
    closesAt: string | null;
    createdAt: string;
  };
  options: PollOption[];
  mine: string | null;
  canVote: boolean;
  canClose: boolean;
  canDelete: boolean;
  tie: boolean;
  totalVotes: number;
}

function relativeTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const minutes = Math.max(0, Math.floor(diff / 60_000));
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  } catch {
    return iso || '';
  }
}

function timeLeft(iso: string): string {
  try {
    const diff = new Date(iso).getTime() - Date.now();
    if (diff <= 0) return 'expiring now';
    const minutes = Math.floor(diff / 60_000);
    if (minutes < 60) return `${minutes}m left`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h left`;
  } catch {
    return '';
  }
}

export default function PollPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const pollId = params.pollId as string;
  const [data, setData] = useState<PollData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voting, setVoting] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    apiClient.getPoll(pollId)
      .then(setData)
      .catch((e: { message?: string }) => setError(e.message || 'You no longer have access to this collection.'));
  }, [pollId]);

  useEffect(() => { load(); }, [load]);

  async function vote(optionId: string) {
    if (voting) return;
    setVoting(optionId);
    try {
      const updated = await apiClient.voteOnPoll(pollId, optionId) as PollData;
      setData(updated);
    } catch (e: unknown) {
      const text = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(text || 'Couldn’t record your vote.');
    } finally {
      setVoting(null);
    }
  }

  async function close() {
    try {
      const updated = await apiClient.closePoll(pollId) as PollData;
      setData(updated);
    } catch (e: unknown) {
      const text = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(text || 'Couldn’t close this poll.');
    }
  }

  async function remove() {
    if (deleting) return;
    setDeleting(true);
    try {
      await apiClient.deletePoll(pollId);
      router.push(`/collection/${id}`);
    } catch (e: unknown) {
      const text = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(text || 'Couldn’t delete this poll.');
      setDeleting(false);
    }
  }

  if (error && !data) return <section className="collab-section"><p role="alert">{error}</p></section>;
  if (!data) return <section className="collab-section"><p>Loading…</p></section>;

  const { poll, options, mine, canVote, canClose, canDelete, tie, totalVotes } = data;
  const closed = poll.state !== 'OPEN';
  const top = Math.max(0, ...options.map((option) => option.count));

  return (
    <section className="collab-section poll-detail">
      <Link className="poll-back" href={`/collection/${id}`}>Back</Link>

      <header className="poll-detail-header">
        <div className="poll-detail-heading">
          <p className="poll-detail-kicker">
            {closed ? 'Closed poll' : 'Open poll'}
            <span className="poll-detail-dot" aria-hidden="true">·</span>
            {relativeTime(poll.createdAt)}
          </p>
          <h1 className="poll-detail-title">{poll.question}</h1>
        </div>
        {!closed && poll.closesAt && (
          <span className="poll-badge poll-badge-live">{timeLeft(poll.closesAt)}</span>
        )}
        {closed && <span className="poll-badge poll-badge-closed">Voting closed</span>}
      </header>

      {error && <p role="alert" className="poll-error">{error}</p>}
      {closed && <p className="poll-detail-note">Voting is closed. You can still view the results.</p>}
      {tie && <p className="poll-detail-note poll-detail-note-tie">It’s a tie. Decide manually, run another poll, or leave this undecided.</p>}

      <ul className="poll-options" aria-label="Poll options">
        {options.map((option) => {
          const percent = totalVotes > 0 ? Math.round((option.count / totalVotes) * 100) : 0;
          const isMine = mine === option.id;
          const isLeader = closed && option.count === top && top > 0;
          return (
            <li key={option.id} className={`poll-option${isMine ? ' poll-option-mine' : ''}${isLeader ? ' poll-option-leader' : ''}`}>
              <button
                type="button"
                className="poll-option-button"
                disabled={!canVote || voting !== null}
                aria-pressed={isMine}
                onClick={() => void vote(option.id)}
              >
                <span className="poll-option-bar" style={{ width: `${percent}%` }} aria-hidden="true" />
                <span className="poll-option-label">{option.label}</span>
                <span className="poll-option-meta">
                  {isMine && <span className="poll-option-check" aria-label="Your vote">✓</span>}
                  <span className="poll-option-count">{option.count}</span>
                  <span className="poll-option-percent">{percent}%</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="poll-detail-footer">
        <p className="poll-detail-total">{totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}</p>
        <div className="poll-detail-actions">
          {canClose && !closed && (
            <button type="button" className="btn btn-secondary" onClick={() => void close()}>Close poll</button>
          )}
          {canDelete && (
            <button type="button" className="btn btn-danger" disabled={deleting} onClick={() => void remove()}>
              {deleting ? 'Deleting…' : 'Delete poll'}
            </button>
          )}
        </div>
      </div>

      {tie && (
        <Link className="btn btn-primary poll-run-another" href={`/collection/${id}/polls/new`}>Run another poll</Link>
      )}
    </section>
  );
}