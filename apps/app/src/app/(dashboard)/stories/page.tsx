'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { LoadingState } from '@/components/LoadingState';

/**
 * LEGACY COMPATIBILITY REDIRECT — /stories
 *
 * There is no global Story product surface anymore. Stories live inside a
 * collection (/collection/:id/story). Old links to /stories redirect to the
 * Collections hub, which is the safe global destination.
 */
export default function LegacyStoriesRedirectPage() {
    const router = useRouter();
    React.useEffect(() => {
        router.replace('/collections');
    }, [router]);
    return <LoadingState variant="cards" count={2} />;
}
