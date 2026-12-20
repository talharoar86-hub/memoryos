'use client';

import dynamic from 'next/dynamic';

const SharePreviewScreen = dynamic(
  () => import('@/components/memory/detail/SharePreviewScreen').then((mod) => mod.SharePreviewScreen),
  { ssr: false, loading: () => <div className="memory-detail-page mdx" aria-busy="true" /> },
);

export default function SharePreviewPage() {
  return <SharePreviewScreen />;
}
