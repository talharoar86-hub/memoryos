'use client';

import Link from 'next/link';
import type { CollectionSummary } from '@memoryos/api-client';
import { CategoryMark } from '@/components/collection/CategoryMark';
import { categoryLabel, collectionBannerSrc, isCollectionCategory } from '@/lib/collectionCategory';

function updatedLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
  if (days < 1) return 'Updated today';
  if (days === 1) return 'Updated 1 day ago';
  if (days < 14) return `Updated ${days} days ago`;
  if (days < 30) return `Updated ${Math.floor(days / 7)} weeks ago`;
  return `Updated ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

function countWord(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

type StatKind = 'memories' | 'stories' | 'wrapped' | 'members';

function StatIcon({ kind }: { kind: StatKind }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };
  switch (kind) {
    case 'memories':
      return (
        <svg {...common}>
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      );
    case 'stories':
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'wrapped':
      return (
        <svg {...common}>
          <polyline points="20 12 20 22 4 22 4 12" />
          <rect x="2" y="7" width="20" height="5" />
          <line x1="12" y1="22" x2="12" y2="7" />
          <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
          <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
        </svg>
      );
    case 'members':
      return (
        <svg {...common}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function CollectionCard({ collection }: { collection: CollectionSummary }) {
  const category = isCollectionCategory(collection.category) ? collection.category : null;
  const badge = categoryLabel(category, collection.categoryLabel);
  const names = (collection.members || []).map((member) => member.displayName).filter(Boolean).slice(0, 2);
  const shown = (collection.members || []).slice(0, 3);
  const extra = Math.max(0, collection.memberCount - shown.length);
  const updated = collection.updatedAt ? updatedLabel(collection.updatedAt) : '';
  const stats: Array<{ kind: StatKind; value: number; label: string }> = [
    { kind: 'memories', value: collection.memoryCount, label: countWord(collection.memoryCount, 'Memory', 'Memories') },
    { kind: 'stories', value: collection.storyCount, label: countWord(collection.storyCount, 'Story', 'Stories') },
    { kind: 'wrapped', value: collection.wrappedCount, label: 'Wrapped' },
    { kind: 'members', value: collection.memberCount, label: countWord(collection.memberCount, 'Member', 'Members') },
  ];

  return (
    <Link href={`/collection/${collection.id}`} className="clib-card" aria-label={`Open collection ${collection.title}`}>
      <div className="clib-banner">
        <img src={collectionBannerSrc(collection.coverImageUrl, category, collection.id)} alt="" />
        {category && badge && (
          <span className="clib-badge">
            <CategoryMark id={category} />
            {badge}
          </span>
        )}
      </div>
      <div className="clib-body">
        {shown.length > 0 && (
          <div className="clib-avatars" aria-hidden="true">
            {shown.map((member) => (
              <span key={member.userId} className="clib-avatar" title={member.displayName}>
                {member.avatarUrl ? <img src={member.avatarUrl} alt="" /> : (member.displayName || '?').slice(0, 1).toUpperCase()}
              </span>
            ))}
            {extra > 0 && <span className="clib-avatar clib-avatar-more">+{extra}</span>}
          </div>
        )}
        <h2>{collection.title}</h2>
        {names.length > 0 && (
          <p className="clib-people">
            <CategoryMark id="personal" />
            <span>{names.join(' & ')}</span>
          </p>
        )}
        <ul className="clib-stats">
          {stats.map((stat) => (
            <li key={stat.kind}>
              <span className="clib-stat-icon"><StatIcon kind={stat.kind} /></span>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </li>
          ))}
        </ul>
        <div className="clib-foot">
          <span>{updated}</span>
          <span className="clib-arrow" aria-hidden="true">→</span>
        </div>
      </div>
    </Link>
  );
}
