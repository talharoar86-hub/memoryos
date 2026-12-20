'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { LoadingState } from '@/components/LoadingState';

/**
 * LEGACY COMPATIBILITY REDIRECT — /wrapped
 *
 * There is no global Wrapped product surface anymore. Wrapped lives inside a
 * collection (/collection/:id/wrapped). Old links to /wrapped redirect to the
 * Collections hub, the safe global destination.
 */
export default function LegacyWrappedListRedirectPage() {
  const router = useRouter();
  React.useEffect(() => {
    router.replace('/collections');
  }, [router]);
  return <LoadingState variant="cards" count={2} />;
}
