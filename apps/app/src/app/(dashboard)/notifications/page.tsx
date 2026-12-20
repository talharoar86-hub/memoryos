'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useNotifications, invalidateCache } from '@/hooks/useData';
import { apiClient, type AppNotification } from '@memoryos/api-client';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { EmptyState } from '@/components/EmptyState';
import { FilterChips } from '@/components/FilterChips';

function matchesFilter(type: string, filter: string): boolean {
  switch (filter) {
    case 'Mentions':
      return type.includes('MENTION');
    case 'Requests':
      return type.startsWith('REQUEST');
    case 'Polls':
      return type.startsWith('POLL');
    case 'Stories':
      return type.startsWith('STORY') || type.startsWith('SUGGESTION');
    case 'All':
      return true;
    default:
      return false;
  }
}

function typeLabel(type: string): string {
  if (type.includes('MENTION')) return 'Mention';
  if (type.startsWith('REQUEST')) return 'Request';
  if (type.startsWith('POLL')) return 'Poll';
  if (type.startsWith('STORY')) return 'Story';
  if (type.startsWith('SUGGESTION')) return 'Suggestion';
  if (type.startsWith('MEMORY')) return 'Memory';
  if (type.startsWith('INVITE')) return 'Invite';
  return type.replace(/_/g, ' ').toLowerCase();
}

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function notificationCopy(n: AppNotification): { title: string; detail: string } {
  const actor = n.actor?.displayName || 'Someone';
  const detail = n.preview?.trim() || `${actor} · ${typeLabel(n.type)}`;
  return {
    title: actor,
    detail,
  };
}

function NotificationBellIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function typeIcon(type: string) {
  if (type.includes('MENTION')) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94" />
      </svg>
    );
  }
  if (type.startsWith('REQUEST') || type.startsWith('INVITE')) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6" />
        <path d="M22 11h-6" />
      </svg>
    );
  }
  if (type.startsWith('POLL')) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 20V10" />
        <path d="M12 20V4" />
        <path d="M6 20v-6" />
      </svg>
    );
  }
  if (type.startsWith('STORY') || type.startsWith('SUGGESTION')) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function iconTone(type: string): { background: string; color: string } {
  if (type.includes('MENTION')) return { background: '#F4ECE4', color: '#5C3826' };
  if (type.startsWith('REQUEST') || type.startsWith('INVITE')) return { background: '#EAF2F7', color: '#3A5F7A' };
  if (type.startsWith('POLL')) return { background: '#F3EEE6', color: '#6A5638' };
  if (type.startsWith('STORY') || type.startsWith('SUGGESTION')) return { background: 'rgba(232,154,174,0.16)', color: '#8a4a5c' };
  return { background: '#F5F1EC', color: '#6B655A' };
}

export default function NotificationsPage() {
  const { data, loading, error, refetch } = useNotifications();
  const router = useRouter();
  const [filter, setFilter] = useState('All');
  const [markingAll, setMarkingAll] = useState(false);

  const items = data?.data || [];
  const unreadCount = Number(data?.unreadCount ?? items.filter((n) => !n.readAt).length);

  const filters = useMemo(
    () =>
      ['All', 'Mentions', 'Requests', 'Polls', 'Stories'].filter((name) => {
        if (name === 'All') return true;
        return items.some((item) => matchesFilter(item.type, name));
      }),
    [items],
  );

  const visible = useMemo(
    () => items.filter((item) => filter === 'All' || matchesFilter(item.type, filter)),
    [items, filter],
  );

  async function open(id: string, href?: string) {
    await apiClient.markNotificationRead(id);
    invalidateCache('notifications');
    if (href) router.push(href);
    else refetch();
  }

  async function markAllRead() {
    setMarkingAll(true);
    try {
      await apiClient.markAllNotificationsRead();
      invalidateCache('notifications');
      await refetch();
    } finally {
      setMarkingAll(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="notif-page">
        <LoadingState variant="list" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="notif-page">
        <ErrorState message={error.message} onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="notif-page">
      <header className="notif-header">
        <Link href="/home" className="settings-back-btn" aria-label="Back home">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Notifications</h1>
          <p className="settings-subtitle">
            {unreadCount > 0 ? `${unreadCount} unread` : 'Mentions, requests, and updates'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            className="notif-mark-all"
            onClick={markAllRead}
            disabled={markingAll}
          >
            {markingAll ? 'Marking…' : 'Mark all read'}
          </button>
        )}
      </header>

      {filters.length > 1 && (
        <div className="notif-filters">
          <FilterChips options={filters} active={filter} onChange={setFilter} />
        </div>
      )}

      {visible.length === 0 ? (
        <EmptyState
          compact
          icon={<NotificationBellIcon />}
          title={filter === 'All' ? 'No notifications yet' : `No ${filter.toLowerCase()} yet`}
          description={
            filter === 'All'
              ? 'Mentions, requests, polls, and story updates will show up here.'
              : 'Try another filter, or check back after more activity in your collections.'
          }
          actionLabel={filter === 'All' ? 'Back home' : 'Show all'}
          onAction={filter === 'All' ? () => router.push('/home') : () => setFilter('All')}
        />
      ) : (
        <section className="notif-list" aria-label="Notifications">
          {visible.map((n) => {
            const unread = !n.readAt;
            const copy = notificationCopy(n);
            const tone = iconTone(n.type);
            return (
              <button
                key={n.id}
                type="button"
                className={`notif-row${unread ? ' notif-row--unread' : ''}`}
                onClick={() => open(n.id, n.href)}
              >
                <span className={`notif-row-icon${n.actor?.avatarUrl ? ' notif-row-icon--avatar' : ''}`} style={n.actor?.avatarUrl ? undefined : tone} aria-hidden="true">
                  {n.actor?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={n.actor.avatarUrl} alt="" />
                  ) : (
                    typeIcon(n.type)
                  )}
                </span>
                <span className="notif-row-body">
                  <span className="notif-row-top">
                    <span className="notif-row-title">{copy.title}</span>
                    <time className="notif-row-time" dateTime={n.createdAt}>
                      {formatRelativeTime(n.createdAt)}
                    </time>
                  </span>
                  <span className="notif-row-detail">{copy.detail}</span>
                  <span className="notif-row-meta">
                    <span className="notif-row-type">{typeLabel(n.type)}</span>
                    {unread && <span className="notif-row-dot" aria-label="Unread" />}
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
