'use client';

import { useParams, usePathname } from 'next/navigation';
import { CollectionChrome } from '@/components/CollectionChrome';

const CHROME_TABS = new Set([
  'memories',
  'story',
  'wrapped',
  'timeline',
  'activity',
  'members',
  'on-this-day',
  'invite',
]);

function showsCollectionChrome(pathname: string): boolean {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'collection' || parts.length < 2) return false;
  const rest = parts.slice(2);
  if (rest.length === 0) return true;
  if (rest.length === 1) return CHROME_TABS.has(rest[0]);
  return false;
}

export default function CollectionLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const pathname = usePathname();
  const id = typeof params.id === 'string' ? params.id : '';
  if (!id || !showsCollectionChrome(pathname)) return children;
  return <CollectionChrome id={id}>{children}</CollectionChrome>;
}
