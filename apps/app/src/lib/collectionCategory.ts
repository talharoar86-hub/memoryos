export const COLLECTION_CATEGORIES = [
  { id: 'couple', label: 'Couple' },
  { id: 'family', label: 'Family' },
  { id: 'friends', label: 'Friends' },
  { id: 'trips', label: 'Trips' },
  { id: 'personal', label: 'Personal' },
  { id: 'custom', label: 'Custom' },
] as const;

export type CollectionCategoryId = (typeof COLLECTION_CATEGORIES)[number]['id'];

const COVERS: Record<CollectionCategoryId, readonly string[]> = {
  couple: ['/collections/covers/couple-1.jpg', '/collections/covers/couple-2.jpg', '/collections/covers/couple-3.jpg'],
  family: ['/collections/covers/family-1.jpg', '/collections/covers/family-2.jpg'],
  friends: ['/collections/covers/friends-1.jpg', '/collections/covers/friends-2.jpg'],
  trips: ['/collections/covers/trips-1.jpg', '/collections/covers/trips-2.jpg', '/collections/covers/trips-3.jpg'],
  personal: ['/collections/covers/personal-1.jpg', '/collections/covers/personal-2.jpg'],
  custom: ['/collections/covers/custom-1.jpg', '/collections/covers/custom-2.jpg'],
};

export function isCollectionCategory(value: string | null | undefined): value is CollectionCategoryId {
  return COLLECTION_CATEGORIES.some((item) => item.id === value);
}

export function categoryLabel(category: string | null | undefined, customLabel?: string | null): string {
  if (category === 'custom') {
    const label = (customLabel || '').trim();
    return label || 'Custom';
  }
  return COLLECTION_CATEGORIES.find((item) => item.id === category)?.label || '';
}

function hashId(id: string): number {
  let n = 0;
  for (let i = 0; i < id.length; i += 1) n = (n + id.charCodeAt(i) * (i + 1)) % 997;
  return n;
}

export function defaultCoverFor(category: string | null | undefined, id: string): string {
  const key: CollectionCategoryId = isCollectionCategory(category) ? category : 'personal';
  const list = COVERS[key];
  return list[hashId(id || key) % list.length];
}

export function collectionBannerSrc(
  coverImageUrl: string | null | undefined,
  category: string | null | undefined,
  id: string,
  width = 640,
): string {
  if (coverImageUrl) {
    if (!coverImageUrl.includes('/api/')) return coverImageUrl;
    const url = new URL(coverImageUrl, 'http://local');
    url.searchParams.set('w', String(width));
    return `${url.pathname}${url.search}`;
  }
  return defaultCoverFor(category, id);
}
