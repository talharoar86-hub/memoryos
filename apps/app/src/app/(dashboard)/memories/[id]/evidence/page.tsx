'use client';

import dynamic from 'next/dynamic';

const EvidenceScreen = dynamic(
  () => import('@/components/memory/detail/EvidenceScreen').then((mod) => mod.EvidenceScreen),
  { ssr: false, loading: () => <div className="memory-detail-page mdx" aria-busy="true" /> },
);

export default function EvidencePage() {
  return <EvidenceScreen />;
}
