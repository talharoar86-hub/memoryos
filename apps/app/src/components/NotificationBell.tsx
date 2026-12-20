'use client';

import Link from 'next/link';
import { useNotifications } from '@/hooks/useData';

export function NotificationBell() {
  const { data } = useNotifications();
  const unread = Number((data as any)?.unreadCount ?? (data as any)?.meta?.unreadCount ?? 0);
  const badge = unread > 9 ? '9+' : String(unread);

  return (
    <Link href="/notifications" className="dashboard-notification" aria-label={unread > 0 ? `Notifications, ${badge} unread` : 'Notifications'}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B655A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {unread > 0 && <span className="dashboard-notification-badge" aria-hidden="true">{badge}</span>}
    </Link>
  );
}
