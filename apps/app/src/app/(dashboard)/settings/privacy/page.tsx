'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdateProfile } from '@/hooks/useData';

export const dynamic = 'force-dynamic';

export default function PrivacySettingsPage() {
  const { data: currentUser, refetch } = useCurrentUser();
  const { update, loading: saving } = useUpdateProfile();

  const [defaultVisibility, setDefaultVisibility] = useState<'SHARED' | 'PRIVATE'>('SHARED');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (currentUser?.preferences?.defaultMemoryVisibility) {
      setDefaultVisibility(currentUser.preferences.defaultMemoryVisibility);
    }
  }, [currentUser]);

  const handleVisibilitySelect = async (val: 'SHARED' | 'PRIVATE') => {
    setDefaultVisibility(val);
    const result = await update({
      preferences: {
        ...(currentUser?.preferences || {}),
        defaultMemoryVisibility: val,
      },
    });

    if (result) {
      refetch();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Privacy & Security</h1>
          <p className="settings-subtitle">Manage how your memories and personal data are shared</p>
        </div>
      </div>

      {savedNotice && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Privacy preference updated
        </div>
      )}

      <div className="settings-section-title">Default Memory Visibility</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${defaultVisibility === 'SHARED' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleVisibilitySelect('SHARED')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Shared with Collection</span>
              <span className="settings-row-sublabel">Visible to members of the space where the memory is added</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultVisibility === 'SHARED' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${defaultVisibility === 'PRIVATE' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => handleVisibilitySelect('PRIVATE')}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Private by Default</span>
              <span className="settings-row-sublabel">Only you can view the memory until explicitly shared</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultVisibility === 'PRIVATE' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>
      </div>

      <div className="settings-section-title">Data Privacy & Encryption</div>
      <div className="settings-card">
        <div className="settings-card-body">
          <div style={{ display: 'flex', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
            <div style={{ color: '#15803D', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
                Zero Ad Tracking
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px', lineHeight: 1.5 }}>
                MemoryOS does not sell your personal memories, imported chats, or photos to third parties or advertisers.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <div style={{ color: '#0369A1', flexShrink: 0 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
                Encrypted at Rest & in Transit
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px', lineHeight: 1.5 }}>
                Your media and conversations are securely stored in isolated private storage buckets and encrypted in transit with TLS 1.3.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

