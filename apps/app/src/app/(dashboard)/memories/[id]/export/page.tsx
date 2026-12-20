'use client';

import dynamic from 'next/dynamic';

const ExportScreen = dynamic(
  () => import('@/components/memory/detail/ExportScreen').then((mod) => mod.ExportScreen),
  { ssr: false, loading: () => <div className="memory-detail-page mdx" aria-busy="true" /> },
);

export default function ExportPage() {
  return <ExportScreen />;
}
