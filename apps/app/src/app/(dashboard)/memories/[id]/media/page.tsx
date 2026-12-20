'use client';

import dynamic from 'next/dynamic';

const MediaScreen = dynamic(
  () => import('@/components/memory/detail/MediaScreen').then((mod) => mod.MediaScreen),
  { ssr: false, loading: () => <div className="memory-detail-page mdx" aria-busy="true" /> },
);

export default function MediaPage() {
  return <MediaScreen />;
}
