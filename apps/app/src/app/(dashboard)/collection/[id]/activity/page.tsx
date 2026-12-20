'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useCollectionActivity } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

type ActivityEvent = {
  id: string;
  actor: { displayName: string; avatarUrl?: string | null } | null;
  eventType: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
};

type DayGroup = {
  date: string;
  displayDate: string;
  events: ActivityEvent[];
};

function eventLabel(type: string): string {
  const map: Record<string, string> = {
    MEMORY_UPDATED: 'Memory added',
    MEMORY_KEPT: 'Memory kept',
    MEMORY_CREATED: 'Memory created',
    STORY_UPDATED: 'Story updated',
    WRAPPED_UPDATED: 'Wrapped created',
    CONTRIBUTION_ADDED: 'Story contribution added',
    STORY_CONTRIBUTION_ADDED: 'Story contribution added',
    MEDIA_ADDED: 'Media added',
    MEMBER_JOINED: 'Joined this collection',
    INVITE_SENT: 'Invite sent',
    PERSPECTIVE_ADDED: 'Added their side',
    COMMENT_ADDED: 'Commented',
    COMMENT_REPLY: 'Replied',
    REQUEST_RECEIVED: 'Asked for a contribution',
    REQUEST_COMPLETED: 'Completed a contribution',
    POLL_OPENED: 'Opened a poll',
    POLL_CLOSED: 'Closed a poll',
    ROLE_CHANGED: 'Changed a role',
    MEMBER_REMOVED: 'Removed a member',
    PRIVACY_CHANGED: 'Changed privacy',
    STORY_SUGGESTION: 'Suggested a story change',
    SUGGESTION_DECIDED: 'Reviewed a suggestion',
  };
  return map[type] || type.replace(/_/g, ' ').toLowerCase();
}

type ActivityFilter = 'All' | 'Memories' | 'Stories' | 'Requests' | 'Polls' | 'Members';

function eventCategory(type: string): ActivityFilter {
  if (type.startsWith('REQUEST')) return 'Requests';
  if (type.startsWith('POLL')) return 'Polls';
  if (type.startsWith('STORY') || type.startsWith('SUGGESTION') || type === 'CONTRIBUTION_ADDED') return 'Stories';
  if (type.startsWith('MEMBER') || type.startsWith('INVITE') || type.startsWith('ROLE') || type === 'ACCESS_REVOKED' || type === 'PRIVACY_CHANGED' || type === 'OWNERSHIP_TRANSFER') return 'Members';
  return 'Memories';
}

function eventHref(event: ActivityEvent, collectionId: string): string | null {
  if (!event.entityId) return null;
  switch (event.entityType) {
    case 'MEMORY':
      return `/memories/${event.entityId}`;
    case 'STORY':
      return `/collection/${collectionId}/story/${event.entityId}`;
    case 'REQUEST':
      return `/collection/${collectionId}/requests/${event.entityId}`;
    case 'POLL':
      return `/collection/${collectionId}/polls/${event.entityId}`;
    case 'SUGGESTION':
      return `/collection/${collectionId}/suggestions/${event.entityId}`;
    case 'COLLECTION':
      return `/collection/${collectionId}`;
    default:
      return null;
  }
}

function eventIcon(type: string): JSX.Element {
  const icons: Record<string, JSX.Element> = {
    MEMORY_UPDATED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>,
    MEMORY_KEPT: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 21l-7-7-3 3-7-7" /><path d="M12 2v20" /><path d="M2 12h20" /></svg>,
    MEMORY_CREATED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>,
    STORY_UPDATED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>,
    WRAPPED_UPDATED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>,
    CONTRIBUTION_ADDED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
    MEDIA_ADDED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>,
    MEMBER_JOINED: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
    INVITE_SENT: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>,
  };
  return icons[type] || <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /></svg>;
}

function eventColor(type: string): string {
  const colors: Record<string, string> = {
    MEMORY_UPDATED: 'var(--color-primary-accent)',
    MEMORY_KEPT: 'var(--color-success)',
    MEMORY_CREATED: 'var(--color-primary)',
    STORY_UPDATED: 'var(--color-secondary-lavender)',
    WRAPPED_UPDATED: 'var(--color-primary-accent)',
    CONTRIBUTION_ADDED: 'var(--color-secondary-peach)',
    MEDIA_ADDED: 'var(--color-primary)',
    MEMBER_JOINED: 'var(--color-success)',
    INVITE_SENT: 'var(--color-secondary-lavender)',
  };
  return colors[type] || 'var(--color-text-muted)';
}

function collapseBursts(events: ActivityEvent[]): Array<ActivityEvent & { burst: number }> {
  const rows: Array<ActivityEvent & { burst: number }> = [];
  for (const event of events) {
    const previous = rows[rows.length - 1];
    const sameActor = previous?.actor?.displayName === event.actor?.displayName;
    const close = previous
      && previous.eventType === event.eventType
      && sameActor
      && Math.abs(new Date(previous.createdAt).getTime() - new Date(event.createdAt).getTime()) < 15 * 60_000;
    if (close && previous) {
      previous.burst += 1;
      continue;
    }
    rows.push({ ...event, burst: 1 });
  }
  return rows;
}

function formatRelativeTime(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const minutes = Math.max(0, Math.floor(diff / 60_000));
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return new Date(iso).toLocaleDateString();
  }
}

function formatDayLabel(iso: string): string {
  try {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

    return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  } catch {
    return iso;
  }
}

export default function ActivityPage() {
  const params = useParams();
  const id = params.id as string;
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const { data, loading, error, refetch } = useCollectionActivity(id);

  const events = (data?.data || []) as ActivityEvent[];
  const [filter, setFilter] = useState<ActivityFilter>('All');
  const filters: ActivityFilter[] = ['All', 'Memories', 'Stories', 'Requests', 'Polls', 'Members'];
  const visibleEvents = events.filter((event) => filter === 'All' || eventCategory(event.eventType) === filter);

  const groupedByDay = useMemo((): DayGroup[] => {
    const dayMap = new Map<string, ActivityEvent[]>();

    for (const event of visibleEvents) {
      const dayKey = new Date(event.createdAt).toISOString().split('T')[0];
      if (!dayMap.has(dayKey)) {
        dayMap.set(dayKey, []);
      }
      dayMap.get(dayKey)!.push(event);
    }

    return Array.from(dayMap.entries())
      .map(([date, dayEvents]) => ({
        date,
        displayDate: formatDayLabel(date),
        events: dayEvents.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      }))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [visibleEvents]);


  const toggleDay = (date: string) => {
    const newSet = new Set(expandedDays);
    if (newSet.has(date)) {
      newSet.delete(date);
    } else {
      newSet.add(date);
    }
    setExpandedDays(newSet);
  };

  const isDayExpanded = (date: string) => expandedDays.has(date);

  return (
    <>
      <section className="collab-section activity-section">
        <div className="activity-header">
          <h2>Activity</h2>
          <p className="activity-subtitle">What's happening in your collection</p>
        </div>

        {loading && !data ? (
          <LoadingState variant="list" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : visibleEvents.length === 0 ? (
          <div className="empty-state empty-state-compact activity-empty">
            <span className="empty-state-icon" aria-hidden>🔔</span>
            <h3 className="empty-state-title">No activity yet</h3>
            <p className="empty-state-text">Activity will appear here as you add memories, create stories, and collaborate with others.</p>
          </div>
        ) : (
          <div className="activity-container">
            <div role="tablist" aria-label="Activity filters">
              {filters.map((name) => (
                <button key={name} type="button" role="tab" aria-selected={filter === name} onClick={() => setFilter(name)}>{name}</button>
              ))}
            </div>
            {groupedByDay.map((dayGroup) => {
              const dayExpanded = isDayExpanded(dayGroup.date);
              const isToday = dayGroup.displayDate === 'Today';
              return (
                <div key={dayGroup.date} className="activity-day">
                  <button
                    className="activity-day-header"
                    onClick={() => toggleDay(dayGroup.date)}
                    aria-expanded={dayExpanded}
                  >
                    <span className="activity-day-label">{dayGroup.displayDate}</span>
                    <span className={`activity-day-count ${isToday ? 'today' : ''}`}>
                      {dayGroup.events.length} {dayGroup.events.length === 1 ? 'event' : 'events'}
                      {isToday && <span className="today-badge">Today</span>}
                    </span>
                    <svg
                      className={`activity-chevron ${dayExpanded ? 'expanded' : ''}`}
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>

                  {dayExpanded && (
                    <ul className="activity-day-items">
                      {collapseBursts(dayGroup.events).map((event) => {
                        const href = eventHref(event, id);
                        return (
                        <li key={event.id} className="activity-item">
                          <div className="activity-item-icon" style={{ backgroundColor: `${eventColor(event.eventType)}20`, color: eventColor(event.eventType) }}>
                            {eventIcon(event.eventType)}
                          </div>
                          <div className="activity-item-content">
                            <div className="activity-item-main">
                              <span className="activity-item-actor">{event.actor?.displayName || 'Someone'}</span>
                              <span className="activity-item-action">{eventLabel(event.eventType)}{event.burst > 1 ? ` · ${event.burst} updates` : ''}</span>
                            </div>
                            {href ? (
                              <Link href={href} className="activity-item-link">Open</Link>
                            ) : !event.entityId ? (
                              <span className="activity-item-link">This item is no longer available</span>
                            ) : null}
                          </div>
                          <time className="activity-item-time" dateTime={event.createdAt}>
                            {formatRelativeTime(event.createdAt)}
                          </time>
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}