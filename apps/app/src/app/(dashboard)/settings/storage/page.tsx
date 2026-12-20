'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@memoryos/api-client';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export const dynamic = 'force-dynamic';

type StorageCategory = { label: string; bytes: number };

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const index = Math.min(i, units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index > 1 ? 1 : 0)} ${units[index]}`;
}

export default function StorageSettingsPage() {
  const [storageData, setStorageData] = useState<{
    totalBytes: number;
    categories: StorageCategory[];
    memoryCount: number;
    mediaCount: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadStorage() {
      setLoading(true);
      setError(null);
      try {
        const memories = await apiClient.getMemories();
        let totalBytes = 0;
        let mediaCount = 0;
        const categories: Record<string, number> = {};

        for (const memory of memories) {
          for (const media of memory.media || []) {
            const size = media.sizeBytes || 0;
            if (size > 0) {
              totalBytes += size;
              mediaCount++;
              const category = media.category || 'Other';
              categories[category] = (categories[category] || 0) + size;
            }
          }
        }

        const categoryMap: Record<string, string> = {
          image: 'Images',
          video: 'Videos',
          audio: 'Audio',
          document: 'Documents',
          pdf: 'Documents',
          archive: 'Imported Files',
        };

        const mappedCategories: StorageCategory[] = Object.entries(categories)
          .map(([key, bytes]) => ({
            label: categoryMap[key.toLowerCase()] || 'Other Media',
            bytes,
          }))
          .sort((a, b) => b.bytes - a.bytes);

        const merged: StorageCategory[] = [];
        for (const cat of mappedCategories) {
          const existing = merged.find((m) => m.label === cat.label);
          if (existing) {
            existing.bytes += cat.bytes;
          } else {
            merged.push({ ...cat });
          }
        }

        setStorageData({
          totalBytes,
          categories: merged.length > 0 ? merged : [
            { label: 'Images', bytes: 0 },
            { label: 'Videos', bytes: 0 },
            { label: 'Imported Files', bytes: 0 },
            { label: 'Stories', bytes: 0 },
            { label: 'Wrapped', bytes: 0 },
            { label: 'Other Media', bytes: 0 },
          ],
          memoryCount: memories.length,
          mediaCount,
        });
      } catch (e: any) {
        setError(e.message || 'Failed to load storage data');
      } finally {
        setLoading(false);
      }
    }
    void loadStorage();
  }, []);

  if (loading && !storageData) return <LoadingState variant="full" />;
  if (error && !storageData) return <ErrorState message={error} />;

  const totalBytes = storageData?.totalBytes || 0;
  const maxCategoryBytes = Math.max(...(storageData?.categories.map((c) => c.bytes) || [1]), 1);

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Storage & Media</h1>
          <p className="settings-subtitle">Manage media assets and storage space</p>
        </div>
      </div>

      <div className="settings-section-title">Storage Usage</div>
      <div className="settings-card">
        <div className="settings-card-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              Total Storage
            </span>
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
              {formatBytes(totalBytes)} · {storageData?.mediaCount || 0} files
            </span>
          </div>

          {(storageData!.categories || []).filter((c) => c.bytes > 0).length > 0 && (
            <div style={{ height: '8px', background: 'var(--color-background-subtle)', borderRadius: '4px', overflow: 'hidden', marginBottom: '12px' }}>
              <div style={{
                height: '100%', width: `${(storageData!.categories[0].bytes / maxCategoryBytes) * 100}%`,
                background: 'var(--color-primary)', borderRadius: '4px',
              }} />
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {storageData!.categories.map((cat) => (
              <div key={cat.label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', marginBottom: '4px' }}>
                  <span style={{ color: 'var(--color-text-primary)' }}>{cat.label}</span>
                  <span style={{ color: 'var(--color-text-muted)' }}>{formatBytes(cat.bytes)}</span>
                </div>
                <div style={{ height: '4px', background: 'var(--color-background-subtle)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', width: `${cat.bytes > 0 ? (cat.bytes / maxCategoryBytes) * 100 : 0}%`,
                    background: 'var(--color-primary)', borderRadius: '2px',
                  }} />
                </div>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--color-border-subtle)', marginTop: 'var(--space-4)', paddingTop: 'var(--space-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
              <span>{storageData?.memoryCount || 0} memories</span>
              <span>{storageData?.mediaCount || 0} media files</span>
            </div>
          </div>
        </div>
      </div>

      <div className="settings-section-title">Data Management</div>
      <div className="settings-card">
        <div className="settings-row" style={{ cursor: 'default', opacity: 0.5 }}>
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#F1F5F9', color: '#475569' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Export My Data</span>
              <span className="settings-row-sublabel">Full archive download — coming soon</span>
            </div>
          </div>
          <span className="btn btn-secondary" style={{ fontSize: 'var(--text-xs)', padding: '6px 12px', cursor: 'not-allowed', opacity: 0.4 }}>
            Disabled
          </span>
        </div>
      </div>
    </div>
  );
}
