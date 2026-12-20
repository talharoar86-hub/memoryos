'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { AvatarMenu } from '@/components/AvatarMenu';
import { NotificationBell } from '@/components/NotificationBell';
import { CreateFlowProvider, useCreateFlow } from '@/components/CreateFlow';

export const dynamic = 'force-dynamic';

const immersivePaths = ['/memories/', '/stories/', '/wrapped/', '/onboarding', '/create-story'];

// Canonical collection readers are immersive:
//   /collection/:id/story/:storyId  and  /collection/:id/wrapped/:wrappedId
// but the collection tabs (/collection/:id/story, /collection/:id/wrapped) are NOT.
const collectionReaderRe = /^\/collection\/[^/]+\/(story|wrapped)\/[^/]+/;

function isImmersivePath(pathname: string): boolean {
  if (pathname.includes('/add-memory')) return true;
  if (collectionReaderRe.test(pathname)) return true;
  return immersivePaths.some((path) => pathname.startsWith(path) && pathname !== path && !pathname.includes('/page'));
}

function hidesTopBar(pathname: string): boolean {
  if (pathname.startsWith('/collection/')) return true;
  // Memory detail and its full-screen child flows are focused keepsakes.
  return /^\/memories\/(?!review(?:\/|$))[^/]+/.test(pathname);
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CreateFlowProvider>
      <DashboardShell>{children}</DashboardShell>
    </CreateFlowProvider>
  );
}

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideBottomNav = isImmersivePath(pathname);
  const hideTopBar = hidesTopBar(pathname);
  const { openHub } = useCreateFlow();

  const items = [
    { href: '/home', label: 'Home', icon: HomeIcon },
    { href: '/collections', label: 'Collections', icon: CollectionsIcon },
    { href: '/memories', label: 'Memories', icon: MemoriesIcon },
    { href: '/studio', label: 'Studio', icon: StudioIcon },
  ];

  return (
    <div className="dashboard-layout">
      {!hideTopBar && (
      <header className="dashboard-header">
        <div className="dashboard-header-inner">
          <Link href="/home" className="dashboard-logo">
            <svg width="32" height="32" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="24" cy="24" r="22" stroke="#3B1F38" strokeWidth="2" fill="none" />
              <circle cx="24" cy="24" r="16" stroke="#E89AAE" strokeWidth="1.5" fill="none" opacity="0.6" />
              <circle cx="24" cy="24" r="8" fill="#3B1F38" />
            </svg>
            <span className="dashboard-logo-text">MemoryOS</span>
          </Link>
          <div className="dashboard-header-actions">
            <NotificationBell />
            <AvatarMenu />
          </div>
        </div>
      </header>
      )}

      <main className={`dashboard-main${hideBottomNav ? ' dashboard-main-immersive' : ''}${hideTopBar ? ' dashboard-main-no-header' : ''}`}>
        {children}
      </main>

      {!hideBottomNav && (
        <nav className="dashboard-nav" aria-label="Primary">
          {items.slice(0, 2).map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/') || (item.href === '/collections' && pathname.startsWith('/collection/'));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`dashboard-nav-item ${isActive ? 'dashboard-nav-item-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon active={isActive} />
                <span className="dashboard-nav-label">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className="dashboard-nav-create"
            onClick={openHub}
            aria-label="Create"
          >
            <span aria-hidden>+</span>
          </button>
          {items.slice(2).map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`dashboard-nav-item ${isActive ? 'dashboard-nav-item-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon active={isActive} />
                <span className="dashboard-nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#E89AAE' : '#6B655A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function CollectionsIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#E89AAE' : '#6B655A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function MemoriesIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#E89AAE' : '#6B655A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function StudioIcon({ active }: { active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={active ? '#E89AAE' : '#6B655A'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0-.33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
