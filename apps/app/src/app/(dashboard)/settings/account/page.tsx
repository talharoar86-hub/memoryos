'use client';

import Link from 'next/link';
import { useCurrentUser } from '@/hooks/useData';
import { useClerk, useUser } from '@clerk/nextjs';

export const dynamic = 'force-dynamic';

export default function AccountSettingsPage() {
  const { data: currentUser, loading } = useCurrentUser();
  const { user } = useUser();
  const { openUserProfile } = useClerk();

  const email = currentUser?.email || user?.emailAddresses?.[0]?.emailAddress || '—';
  const clerkId = user?.id || currentUser?.clerkUserId || '—';
  const createdAt = user?.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '—';

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Account & Security</h1>
          <p className="settings-subtitle">Manage your login details and authentication</p>
        </div>
      </div>

      <div className="settings-card">
        <div className="settings-card-body">
          <div className="settings-input-group">
            <span className="settings-label">Primary Email</span>
            <div style={{ padding: '10px 14px', background: 'var(--color-background-subtle)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
              {email}
            </div>
          </div>

          <div className="settings-input-group">
            <span className="settings-label">Account ID</span>
            <div style={{ padding: '10px 14px', background: 'var(--color-background-subtle)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
              {clerkId}
            </div>
          </div>

          <div className="settings-input-group">
            <span className="settings-label">Member Since</span>
            <div style={{ padding: '10px 14px', background: 'var(--color-background-subtle)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
              {createdAt}
            </div>
          </div>

          <div style={{ marginTop: 'var(--space-4)', borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
            <button
              type="button"
              onClick={() => openUserProfile?.()}
              className="settings-btn-primary"
              style={{ background: 'var(--color-background-subtle)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border-subtle)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Manage Security & Password in Clerk
            </button>
          </div>
        </div>
      </div>

      <div className="settings-section-title">Danger Zone</div>
      <div className="settings-card">
        <Link href="/settings/delete-account" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#FEF2F2', color: '#DC2626' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label" style={{ color: '#DC2626' }}>Delete Account</span>
              <span className="settings-row-sublabel">Permanently delete your data</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>
      </div>
    </div>
  );
}
