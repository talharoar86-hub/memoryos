'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/Icon';
import { Avatar } from '../ui';

const titles: Record<string, { group: string; label: string }> = {
  '/': { group: 'Overview', label: 'Dashboard' },
  '/users': { group: 'People', label: 'Users' },
  '/collections': { group: 'People', label: 'Collections' },
  '/memories': { group: 'Content', label: 'Memories' },
  '/stories': { group: 'Content', label: 'Stories' },
  '/wrapped': { group: 'Content', label: 'Wrapped' },
  '/studio': { group: 'Content', label: 'Studio' },
  '/imports': { group: 'Operations', label: 'Imports' },
  '/ai': { group: 'Operations', label: 'AI Operations' },
  '/moderation': { group: 'Operations', label: 'Moderation' },
  '/notifications': { group: 'Operations', label: 'Notifications' },
  '/billing': { group: 'Revenue', label: 'Billing' },
  '/audit': { group: 'System', label: 'Audit Log' },
  '/settings': { group: 'System', label: 'Settings' },
};

export function Topbar({ onOpenMenu, onOpenPalette }: { onOpenMenu: () => void; onOpenPalette: () => void }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const base = `/${pathname.split('/').filter(Boolean)[0] ?? ''}`;
  const crumb = titles[base] ?? { group: 'MemoryOS', label: 'Detail' };
  const isDetail = pathname.split('/').filter(Boolean).length > 1;

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="icon-btn menu-btn" onClick={onOpenMenu} aria-label="Open navigation">
          <Icon name="menu" size={19} />
        </button>
        <div className="crumbs">
          <span>{crumb.group}</span>
          <span className="crumbs-sep">/</span>
          <strong>{crumb.label}</strong>
          {isDetail ? (
            <>
              <span className="crumbs-sep">/</span>
              <span>Detail</span>
            </>
          ) : null}
        </div>
      </div>

      <div className="topbar-right">
        <span className="env-pill">
          <span className="env-dot" />
          Production
        </span>

        <button type="button" className="search-trigger" onClick={onOpenPalette} aria-label="Search">
          <Icon name="search" size={15} />
          <span>Search or jump to…</span>
          <span className="kbd">Ctrl</span>
          <span className="kbd">K</span>
        </button>

        <Link href="/notifications" className="icon-btn" aria-label="Notifications">
          <Icon name="notifications" size={18} />
          <span className="dot" />
        </Link>

        <div style={{ position: 'relative' }} ref={wrapRef}>
          <button
            type="button"
            className="topbar-user"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
          >
            <Avatar name="Ayesha Khan" size="sm" />
            <span className="topbar-user-copy">
              <strong>Ayesha Khan</strong>
              <span>Super admin</span>
            </span>
            <Icon name="chevronDown" size={13} />
          </button>

          {menuOpen ? (
            <div className="menu-pop" role="menu">
              <div className="menu-head">
                <strong>Ayesha Khan</strong>
                <span>ayesha@memoryos.app</span>
              </div>
              <div className="menu-sep" />
              <Link href="/settings" className="menu-item" role="menuitem">
                <Icon name="settings" size={15} /> Admin settings
              </Link>
              <Link href="/audit" className="menu-item" role="menuitem">
                <Icon name="audit" size={15} /> Audit log
              </Link>
              <Link href="/settings#integrations" className="menu-item" role="menuitem">
                <Icon name="key" size={15} /> API keys
              </Link>
              <div className="menu-sep" />
              <button type="button" className="menu-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                <Icon name="logout" size={15} /> Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
