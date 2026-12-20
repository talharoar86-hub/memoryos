'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCollection, useCurrentUser, useOnThisDay, useRefreshWhileVisible, useUpdateMemoryFavorite } from '@/hooks/useData';
import { loadCardImage } from '@/lib/mediaFetchQueue';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { MemoryCard } from '@/components/MemoryCard';
import CreatePollModal from '@/components/CreatePollModal';
import { withReturnTo } from '@/lib/returnTo';
import { useCallback, useEffect, useState } from 'react';
import type { Memory } from '@memoryos/api-client';

interface PollSummary {
  id: string;
  question: string;
  state: string;
  creatorId: string;
  closesAt: string | null;
  createdAt: string;
  optionCount: number;
  totalVotes: number;
  mine: string | null;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso || '';
  }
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
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${weeks}w ago`;
    return formatDate(iso);
  } catch {
    return formatDate(iso);
  }
}

function greetingFor(name: string): string {
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = name.trim().split(/\s+/)[0] || 'there';
  return `${part}, ${first}`;
}

function CoverThumb({ src, className }: { src: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(src.startsWith('/api/') ? null : src);

  useEffect(() => {
    if (!src.startsWith('/api/')) {
      setUrl(src);
      return;
    }
    let cancelled = false;
    loadCardImage(src).then((objectUrl) => {
      if (!cancelled) setUrl(objectUrl);
    }).catch(() => {
      if (!cancelled) setUrl(null);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!url) return null;
  return <img src={url} alt="" className={className} />;
}

/** Friendly, real-server-event labels. Falls back to the raw type. */
function eventLabel(eventType: string): string {
  const map: Record<string, string> = {
    MEMORY_UPDATED: 'added a memory',
    MEMORY_KEPT: 'kept a memory',
    MEMORY_CREATED: 'added a memory',
    STORY_UPDATED: 'updated a story',
    WRAPPED_UPDATED: 'created a Wrapped',
    CONTRIBUTION_ADDED: 'added to a story',
    STORY_CONTRIBUTION_ADDED: 'added to a story',
    MEDIA_ADDED: 'added a photo',
    MEMBER_JOINED: 'joined this collection',
    INVITE_SENT: 'sent an invite',
  };
  return map[eventType] || eventType.replace(/_/g, ' ').toLowerCase();
}

export default function CollectionOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const search = useSearchParams();
  const id = params.id as string;
  const { data, loading, error, refreshError, refetch } = useCollection(id);
  const { data: me } = useCurrentUser();
  const { data: onThisDay } = useOnThisDay(id);
  const { update: updateFavorite } = useUpdateMemoryFavorite();
  const [favoriteOverrides, setFavoriteOverrides] = useState<Record<string, boolean>>({});
  const [pollModalOpen, setPollModalOpen] = useState(() => search.get('newPoll') === '1');
  useRefreshWhileVisible(refetch, 25000);

  useEffect(() => {
    setFavoriteOverrides({});
  }, [data]);

  const handleFavorite = useCallback(async (memory: Memory) => {
    const next = !(favoriteOverrides[memory.id] ?? memory.isFavorite);
    setFavoriteOverrides((prev) => ({ ...prev, [memory.id]: next }));
    const updated = await updateFavorite(memory.id, next);
    if (!updated) {
      setFavoriteOverrides((prev) => {
        const copy = { ...prev };
        delete copy[memory.id];
        return copy;
      });
    }
    return updated;
  }, [favoriteOverrides, updateFavorite]);

  if (loading && !data) return <LoadingState variant="cards" count={4} />;
  if (error && !data) return <ErrorState message={error.message} onRetry={refetch} />;
  if (!data) return null;

  const memories = data.recentMemories || [];
  const activity = data.latestActivity || [];
  const polls = (data.polls || []) as PollSummary[];
  const story = data.stories?.[0];
  const storyCount = Number(data.storyCount || (story ? 1 : 0));
  const storyThumbs = [
    story?.coverImageUrl,
    ...memories.map((memory: Memory) => memory.media?.[0]?.url),
  ].filter((src): src is string => Boolean(src)).slice(0, 2);
  const greetName = me?.name || 'there';

  return (
    <>
      {refreshError && (
        <p role="status">Couldn’t refresh. Showing saved collection. <button type="button" className="btn btn-secondary" onClick={refetch}>Retry</button></p>
      )}

      {/* ── Collaboration state ───────────────────────────────── */}
      <section className="collab-section" aria-labelledby="collaboration-heading">
        <h2 id="collaboration-heading" className="visually-hidden">Collaboration</h2>
        <div className="collab-greet">
          <div className="collab-greet-copy">
            <p className="collab-greet-kicker">Your Collection</p>
            <h3 className="collab-greet-title">{greetingFor(greetName)} <span aria-hidden="true">✨</span></h3>
            <p className="collab-greet-text">This is your space for all the memories, stories and moments you share together.</p>
            <div className="collab-greet-actions">
              <Link className="collab-greet-import" href={`/create-story?collectionId=${encodeURIComponent(id)}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Import Chat
                <span aria-hidden="true">→</span>
              </Link>
              <Link className="collab-greet-invite" href={`/collection/${id}/invite`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
                Invite
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <img src="/collections/greeting-mascot.jpg" alt="" className="collab-greet-art" />
        </div>
      </section>

      <section className="collab-section" aria-labelledby="collaborate-heading">
        <h2 id="collaborate-heading">Collaborate</h2>
        <div className="collab-empty-actions">
          <Link className="btn btn-primary" href={`/collection/${id}/memories?addMemory=1`}>Add Memory</Link>
          <Link className="btn btn-secondary" href={`/collection/${id}/requests/new`}>Request contribution</Link>
          <button type="button" className="btn btn-secondary" onClick={() => setPollModalOpen(true)}>Create poll</button>
        </div>
      </section>

      {/* ── Polls ─────────────────────────────────────────────── */}
      <section className="collab-section" aria-labelledby="polls-heading">
        <div className="section-header-row">
          <h2 id="polls-heading">Polls</h2>
          <button type="button" className="poll-section-create" onClick={() => setPollModalOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create poll
          </button>
        </div>
        {polls.length === 0 ? (
          <div className="collab-empty">
            <span className="collab-empty-icon" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <h3>No polls yet</h3>
            <p>Ask everyone in this collection a question and decide together.</p>
            <div className="collab-empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => setPollModalOpen(true)}>Create poll</button>
            </div>
          </div>
        ) : (
          <ul className="poll-list" aria-label="Collection polls">
            {polls.map((poll) => {
              const closed = poll.state !== 'OPEN';
              return (
                <li key={poll.id} className={`poll-list-item${closed ? ' poll-list-item-closed' : ''}`}>
                  <Link className="poll-list-link" href={`/collection/${id}/polls/${poll.id}`}>
                    <span className="poll-list-copy">
                      <span className="poll-list-question">{poll.question}</span>
                      <span className="poll-list-meta">
                        {closed ? 'Closed' : 'Open'} · {poll.totalVotes} {poll.totalVotes === 1 ? 'vote' : 'votes'} · {relativeTime(poll.createdAt)}
                        {poll.mine && <span className="poll-list-voted"> · Voted</span>}
                      </span>
                    </span>
                    <span className={`poll-badge ${closed ? 'poll-badge-closed' : 'poll-badge-live'}`}>
                      {closed ? 'Closed' : 'Open'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ── Recent memories rail ──────────────────────────────── */}
      <section className="collab-section" aria-labelledby="recent-memories-heading">
        <div className="section-header-row">
          <h2 id="recent-memories-heading">Recent Memories</h2>
          <Link href={`/collection/${id}/memories`}>View all</Link>
        </div>
        {memories.length === 0 ? (
          <div className="collab-empty">
            <span className="collab-empty-icon" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
            <h3>No memories yet</h3>
            <p>Add a memory or import your chat to start preserving moments.</p>
            <div className="collab-empty-actions">
              <Link className="btn btn-primary" href={`/collection/${id}/memories?addMemory=1`}>Add Memory</Link>
              <Link className="btn btn-secondary" href={`/create-story?collectionId=${encodeURIComponent(id)}`}>Import Chat</Link>
            </div>
          </div>
        ) : (
          <div className="collab-rail">
            <ul className="collab-rail-track" aria-label="Recent memories">
              {memories.map((m: Memory) => {
                const favorite = favoriteOverrides[m.id];
                const memory = favorite === undefined ? m : { ...m, isFavorite: favorite };
                return (
                <li key={m.id} className="collab-rail-item collab-rail-item-memory">
                  <MemoryCard
                    memory={memory}
                    collectionTitle={data.title}
                    onOpen={() => router.push(withReturnTo(`/memories/${m.id}`, `/collection/${id}`))}
                    onFavorite={(mem) => { void handleFavorite(mem); }}
                  />
                </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* ── Continue story ───────────────────────────────────── */}
      {story ? (
        <section className="collab-section" aria-labelledby="continue-story-heading">
          <Link
            className="collab-continue-story-card"
            href={withReturnTo(`/collection/${id}/story/${story.id}`, `/collection/${id}`)}
          >
            <span className="collab-continue-story-accent" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </span>
            <span className="collab-continue-story-copy">
              <h2 id="continue-story-heading">Continue your story</h2>
              <p>You have {storyCount} {storyCount === 1 ? 'story' : 'stories'} ready to view.</p>
            </span>
            <span className="collab-continue-story-cta">View Story</span>
            {storyThumbs.length > 0 && (
              <span className="collab-continue-thumbs" aria-hidden="true">
                {storyThumbs.map((src) => (
                  <CoverThumb key={src} src={src} className="collab-continue-thumb" />
                ))}
              </span>
            )}
          </Link>
        </section>
      ) : (
        <section className="collab-section" aria-labelledby="continue-story-heading">
          <h2 id="continue-story-heading">Story</h2>
          <div className="collab-empty">
            <span className="collab-empty-icon" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </span>
            <h3>No story yet</h3>
            <p>Generate a story from this collection&apos;s memories when you&apos;re ready.</p>
            <div className="collab-empty-actions">
              <Link className="btn btn-primary" href={`/collection/${id}/story`}>Create Story</Link>
            </div>
          </div>
        </section>
      )}

      {onThisDay?.hasContent && (
        <section className="collab-section">
          <h2>On This Day</h2>
          <Link className="collab-card" href={`/collection/${id}/on-this-day`}>Relive this moment</Link>
        </section>
      )}

      {/* ── Latest activity rail ──────────────────────────────── */}
      <section className="collab-section" aria-labelledby="latest-activity-heading">
        <div className="section-header-row">
          <h2 id="latest-activity-heading">Latest Activity</h2>
          <Link href={`/collection/${id}/activity`}>View all</Link>
        </div>
        {activity.length === 0 ? (
          <div className="collab-empty">
            <span className="collab-empty-icon" aria-hidden>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </span>
            <h3>No activity yet</h3>
            <p>Activity appears as you keep memories and build this collection together.</p>
          </div>
        ) : (
          <div className="collab-rail">
            <ul className="collab-rail-track" aria-label="Latest activity">
              {activity.map((e: any) => {
                const actor = e.actor?.displayName || 'Someone';
                const href = e.entityType === 'MEMORY' && e.entityId
                  ? withReturnTo(`/memories/${e.entityId}`, `/collection/${id}`)
                  : `/collection/${id}/activity`;
                return (
                  <li key={e.id} className="collab-rail-item">
                    <Link
                      href={href}
                      className="collab-activity-card"
                      aria-label={`${actor} ${eventLabel(e.eventType as string)} · ${relativeTime(e.createdAt as string)}`}
                    >
                      <span className="collab-activity-avatar" aria-hidden>
                        {e.actor?.avatarUrl ? <img src={e.actor.avatarUrl} alt="" /> : actor.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="collab-activity-copy">
                        <span className="collab-activity-event">{actor} {eventLabel(e.eventType as string)}</span>
                        {typeof e.metadata?.title === 'string' && e.metadata.title ? (
                          <span className="collab-activity-detail">{e.metadata.title}</span>
                        ) : null}
                        <span className="collab-activity-time">{relativeTime(e.createdAt as string)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {pollModalOpen && (
        <CreatePollModal
          collectionId={id}
          targetType={search.get('memoryId') ? 'MEMORY' : search.get('storyId') ? 'STORY' : 'COLLECTION'}
          targetId={search.get('memoryId') || search.get('storyId') || null}
          onClose={() => {
            setPollModalOpen(false);
            if (search.get('newPoll')) {
              const query = new URLSearchParams(search.toString());
              query.delete('newPoll');
              router.replace(`/collection/${id}${query.toString() ? `?${query.toString()}` : ''}`);
            }
          }}
          onCreated={(pollId) => {
            setPollModalOpen(false);
            router.push(`/collection/${id}/polls/${pollId}`);
          }}
        />
      )}
    </>
  );
}
