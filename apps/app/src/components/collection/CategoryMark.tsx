import type { CollectionCategoryId } from '@/lib/collectionCategory';

type MarkId = CollectionCategoryId | 'all';

export function CategoryMark({ id }: { id: MarkId }) {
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
  switch (id) {
    case 'all':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'couple':
      return (
        <svg {...common}>
          <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" />
        </svg>
      );
    case 'family':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.2" />
          <circle cx="16" cy="8" r="2.2" />
          <circle cx="12" cy="13" r="1.8" />
          <path d="M4.5 19a3.5 3.5 0 0 1 7 0M12.5 19a3.5 3.5 0 0 1 7 0M8.2 19a3.2 3.2 0 0 1 7.6 0" />
        </svg>
      );
    case 'friends':
      return (
        <svg {...common}>
          <circle cx="8" cy="9" r="2.4" />
          <circle cx="16" cy="9" r="2.4" />
          <path d="M3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0" />
        </svg>
      );
    case 'trips':
      return (
        <svg {...common}>
          <path d="M3 18l6-7 4 4 3-3 5 6" />
          <path d="M3 18h18" />
        </svg>
      );
    case 'personal':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3" />
          <path d="M5 19a7 7 0 0 1 14 0" />
        </svg>
      );
    case 'custom':
      return (
        <svg {...common}>
          <path d="M12 3l1.6 4.8H18l-3.8 2.8 1.5 4.7L12 12.8 8.3 15.3l1.5-4.7L6 7.8h4.4z" />
        </svg>
      );
    default: {
      const exhaustive: never = id;
      return exhaustive;
    }
  }
}
