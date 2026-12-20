'use client';

import { useRouter } from 'next/navigation';
import { StudioCreation, StudioCreationStatus } from '@memoryos/api-client';

interface StudioCreationCardProps {
  creation: StudioCreation;
}

const STATUS_CLASS_MAP: Record<StudioCreationStatus, string> = {
  COMPLETED: 'studio-creation-status-completed',
  PROCESSING: 'studio-creation-status-processing',
  QUEUED: 'studio-creation-status-queued',
  FAILED: 'studio-creation-status-failed',
  EXPIRED: 'studio-creation-status-expired',
};

export function StudioCreationCard({ creation }: StudioCreationCardProps) {
  const router = useRouter();

  const humanizeTemplateId = (id: string) => {
    return id
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <div className="studio-creation-card" onClick={() => router.push(`/studio/creations/${creation.id}`)}>
      <div className="studio-creation-thumb">
        {creation.outputUrl ? (
          <img src={creation.outputUrl} alt={humanizeTemplateId(creation.templateId)} />
        ) : creation.thumbnailUrl ? (
          <img src={creation.thumbnailUrl} alt={humanizeTemplateId(creation.templateId)} />
        ) : (
          <div className="studio-creation-thumb-placeholder">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <span>{creation.outputType}</span>
          </div>
        )}
        <span className={`studio-creation-status ${STATUS_CLASS_MAP[creation.status] || 'studio-creation-status-queued'}`}>
          {creation.status}
        </span>
      </div>
      <div className="studio-creation-info">
        <div className="studio-creation-name">{humanizeTemplateId(creation.templateId)}</div>
        <div className="studio-creation-meta">
          {creation.sourceType} · {new Date(creation.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      </div>
    </div>
  );
}
