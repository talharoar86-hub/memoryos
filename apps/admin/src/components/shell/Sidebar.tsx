'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navGroups } from '@/lib/nav';
import { Icon } from '../ui/Icon';

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}) {
  const pathname = usePathname();

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <aside className={`sidebar${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' is-open' : ''}`}>
      <div className="brand">
        <span className="brand-mark">
          <Icon name="sparkles" size={18} />
        </span>
        <span className="brand-text">
          <strong>MemoryOS</strong>
          <span>Admin</span>
        </span>
      </div>

      <nav className="nav" aria-label="Main navigation">
        {navGroups.map((group) => (
          <div className="nav-group" key={group.label}>
            <div className="nav-label">{group.label}</div>
            {group.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item${isActive(item.href) ? ' is-active' : ''}`}
                title={collapsed ? item.label : undefined}
                onClick={onCloseMobile}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
                {item.badge ? (
                  <span className={`nav-badge${item.badgeTone === 'danger' ? ' is-danger' : ''}`}>{item.badge}</span>
                ) : null}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-foot">
        <div className="workspace" title="Production workspace">
          <span className="avatar avatar-sm" style={{ background: 'linear-gradient(140deg, #f6c1cf, #b96f8d)' }}>
            M
          </span>
          <span className="workspace-copy">
            <strong>MemoryOS HQ</strong>
            <span>
              <span className="status-dot is-online" /> Production
            </span>
          </span>
        </div>
        <button type="button" className="collapse-btn" onClick={onToggleCollapse}>
          <Icon name={collapsed ? 'chevronRight' : 'collapse'} size={14} />
          <span className="collapse-label">{collapsed ? '' : 'Collapse sidebar'}</span>
        </button>
      </div>
    </aside>
  );
}
