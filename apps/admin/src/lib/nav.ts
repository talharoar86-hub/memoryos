export type IconName =
  | 'overview'
  | 'users'
  | 'collections'
  | 'memories'
  | 'imports'
  | 'ai'
  | 'stories'
  | 'wrapped'
  | 'studio'
  | 'moderation'
  | 'notifications'
  | 'billing'
  | 'audit'
  | 'settings'
  | 'search'
  | 'menu'
  | 'close'
  | 'chevronRight'
  | 'chevronDown'
  | 'chevronLeft'
  | 'arrowUp'
  | 'arrowDown'
  | 'arrowUpRight'
  | 'arrowDownRight'
  | 'sort'
  | 'more'
  | 'check'
  | 'alert'
  | 'clock'
  | 'mail'
  | 'download'
  | 'filter'
  | 'plus'
  | 'external'
  | 'sparkles'
  | 'database'
  | 'shield'
  | 'activity'
  | 'refresh'
  | 'eye'
  | 'ban'
  | 'trash'
  | 'edit'
  | 'logout'
  | 'collapse'
  | 'heart'
  | 'comment'
  | 'image'
  | 'zap'
  | 'server'
  | 'key'
  | 'flag'
  | 'building';

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: string;
  badgeTone?: 'default' | 'danger';
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ href: '/', label: 'Dashboard', icon: 'overview' }],
  },
  {
    label: 'People',
    items: [
      { href: '/users', label: 'Users', icon: 'users' },
      { href: '/collections', label: 'Collections', icon: 'collections' },
    ],
  },
  {
    label: 'Content',
    items: [
      { href: '/memories', label: 'Memories', icon: 'memories' },
      { href: '/stories', label: 'Stories', icon: 'stories' },
      { href: '/wrapped', label: 'Wrapped', icon: 'wrapped' },
      { href: '/studio', label: 'Studio', icon: 'studio' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { href: '/imports', label: 'Imports', icon: 'imports', badge: '6', badgeTone: 'danger' },
      { href: '/ai', label: 'AI Operations', icon: 'ai' },
      { href: '/moderation', label: 'Moderation', icon: 'moderation', badge: '7', badgeTone: 'danger' },
      { href: '/notifications', label: 'Notifications', icon: 'notifications' },
    ],
  },
  {
    label: 'Revenue',
    items: [{ href: '/billing', label: 'Billing', icon: 'billing' }],
  },
  {
    label: 'System',
    items: [
      { href: '/audit', label: 'Audit Log', icon: 'audit' },
      { href: '/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

export const allNavItems = navGroups.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label }))
);
