'use client';

import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useStudioCreation } from '@/hooks/useData';
import { apiClient } from '@memoryos/api-client';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { StudioEmptyIllustration } from '@/components/empty-states/StudioEmptyIllustration';
import { EmptyState } from '@/components/EmptyState';

const STATUS_CLASS_MAP: Record<string, string> = {
  COMPLETED: 'studio-creation-status-completed',
  PROCESSING: 'studio-creation-status-processing',
  QUEUED: 'studio-creation-status-queued',
  FAILED: 'studio-creation-status-failed',
  EXPIRED: 'studio-creation-status-expired',
};

export default function CreationDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: creation, loading, error, refetch } = useStudioCreation(params.id);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);

  if (loading && !creation) {
    return <LoadingState variant="full" />;
  }

  if (error && !creation) {
    return <ErrorState message={deleteError} onRetry={refetch} />;
  }

  if (!creation) {
    return (
      <EmptyState
        icon={<StudioEmptyIllustration />}
        title="Creation not found"
        description="This creation may have been removed or is no longer available."
      />
    );
  }

  const isCompleted = creation.status === 'COMPLETED';
  const isFailed = creation.status === 'FAILED';

  const handleShare = async () => {
    if (!creation.outputUrl) return;
    try {
      await navigator.share({
        title: 'My MemoryOS Creation',
        url: creation.outputUrl,
      });
    } catch {
      await navigator.clipboard.writeText(creation.outputUrl);
    }
  };

  const handleDownload = async () => {
    if (!creation.outputUrl) return;
    const a = document.createElement('a');
    a.href = creation.outputUrl;
    a.download = `creation-${creation.id}.${creation.outputType.toLowerCase()}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDelete = async () => {
    if (!creation) return;
    try {
      await apiClient.deleteStudioCreation(creation.id);
      router.push('/studio/creations');
    } catch {
      setDeleteError('Failed to delete creation. Please try again.');
    }
  };

  return (
    <div className="studio-creation-detail-page">
      <div className="page-header">
        <div className="page-header-text">
          <h1 className="page-title">Creation</h1>
          <p className="page-subtitle">
            {creation.templateId.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => router.back()}>
          Back
        </button>
      </div>

      <div className="studio-tabs">
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio' || pathname.startsWith('/studio/templates') || pathname.startsWith('/studio/create') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio')}
        >
          Explore
        </button>
        <button
          type="button"
          className={`studio-tab ${pathname === '/studio/creations' || pathname.startsWith('/studio/creations/') ? 'studio-tab-active' : ''}`}
          onClick={() => router.push('/studio/creations')}
        >
          My Creations
        </button>
      </div>

      <div className="studio-creation-asset">
        {creation.outputUrl ? (
          <img
            src={creation.outputUrl}
            alt="Creation"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : creation.thumbnailUrl ? (
          <img
            src={creation.thumbnailUrl}
            alt="Creation"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <div className="studio-creation-asset-placeholder">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>
              {creation.outputType} Preview
            </span>
          </div>
        )}
        <span className={`studio-creation-status ${STATUS_CLASS_MAP[creation.status] || 'studio-creation-status-queued'}`}>
          {creation.status}
        </span>
      </div>

      <div className="studio-creation-info">
        <div className="studio-creation-info-row">
          <span className="studio-creation-info-label">Template</span>
          <span className="studio-creation-info-value">
            {creation.templateId.replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
          </span>
        </div>
        {creation.themeId && (
          <div className="studio-creation-info-row">
            <span className="studio-creation-info-label">Theme</span>
            <span className="studio-creation-info-value">{creation.themeId}</span>
          </div>
        )}
        <div className="studio-creation-info-row">
          <span className="studio-creation-info-label">Source</span>
          <span className="studio-creation-info-value">{creation.sourceType}</span>
        </div>
        <div className="studio-creation-info-row">
          <span className="studio-creation-info-label">Created</span>
          <span className="studio-creation-info-value">
            {new Date(creation.createdAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>
        {creation.outputUrl && (
          <div className="studio-creation-info-row">
            <span className="studio-creation-info-label">Output</span>
            <span className="studio-creation-info-value">{creation.outputType}</span>
          </div>
        )}
      </div>

      {isFailed && (
        <div className="studio-creation-info" style={{ border: '1px solid #F5C6CB' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-base)', fontWeight: 600, color: '#C0392B' }}>
              Generation Failed
            </span>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', margin: 0 }}>
              {creation.errorMessage || 'An unknown error occurred during generation.'}
            </p>
            {creation.errorCode && (
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                Error code: {creation.errorCode}
              </span>
            )}
          </div>
        </div>
      )}

      {isCompleted && (
        <div className="studio-creation-actions">
          <button className="btn btn-primary" onClick={handleShare} disabled={!creation.outputUrl}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
            Share
          </button>
          <button className="btn btn-secondary" onClick={handleDownload} disabled={!creation.outputUrl}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download
          </button>
        </div>
      )}

      <button
        className="studio-creation-delete"
        onClick={() => setShowDeleteConfirm(true)}
      >
        Delete Creation
      </button>

      {showDeleteConfirm && (
        <div className="studio-generating-overlay" onClick={() => setShowDeleteConfirm(false)}>
          <div className="studio-generating-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="studio-generating-title" style={{ color: '#C0392B' }}>Delete creation?</h3>
            <p className="studio-generating-text">
              This action cannot be undone. Your creation will be permanently removed.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={() => setShowDeleteConfirm(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleDelete} style={{ background: '#C0392B' }}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
