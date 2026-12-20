'use client';

import Link from 'next/link';
import { useCurrentUser } from '@/hooks/useData';
import { useClerk, useUser } from '@clerk/nextjs';

export const dynamic = 'force-dynamic';

export default function SettingsHubPage() {
  const { data: currentUser, loading } = useCurrentUser();
  const { user } = useUser();
  const { signOut } = useClerk();

  const handleSignOut = () => {
    void signOut({ redirectUrl: '/sign-in' });
  };

  const displayName = currentUser?.name || user?.fullName || user?.firstName || 'User';
  const displayEmail = currentUser?.email || user?.emailAddresses?.[0]?.emailAddress || '';
  const avatarUrl = currentUser?.avatarUrl || user?.imageUrl;
  const initials = displayName[0]?.toUpperCase() || 'U';

  const themeLabel = currentUser?.preferences?.theme
    ? currentUser.preferences.theme.charAt(0).toUpperCase() + currentUser.preferences.theme.slice(1)
    : 'System';
  const aiToneLabel = currentUser?.preferences?.aiTone
    ? currentUser.preferences.aiTone.charAt(0).toUpperCase() + currentUser.preferences.aiTone.slice(1)
    : 'Warm';

  return (
    <div className="settings-container">
      <div className="settings-header">
        <div className="settings-title-group">
          <h1 className="settings-title">Settings</h1>
          <p className="settings-subtitle">Manage your account and preferences</p>
        </div>
      </div>

      {/* Profile Hero Card */}
      <div className="settings-card">
        <Link href="/settings/profile" className="settings-profile-hero settings-row-interactive" style={{ textDecoration: 'none' }}>
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="settings-avatar-big" />
          ) : (
            <div className="settings-avatar-big">{initials}</div>
          )}
          <div className="settings-row-texts" style={{ flex: 1 }}>
            <div className="settings-row-label" style={{ fontSize: 'var(--text-base)' }}>{displayName}</div>
            <div className="settings-row-sublabel">{displayEmail}</div>
            {currentUser?.bio && (
              <div className="settings-row-sublabel" style={{ marginTop: '4px', fontStyle: 'italic', opacity: 0.85 }}>
                &ldquo;{currentUser.bio}&rdquo;
              </div>
            )}
          </div>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.5 }}>
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </Link>
      </div>

      {/* Account Section */}
      <div className="settings-section-title">Account</div>
      <div className="settings-card">
        <Link href="/settings/profile" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#F4ECE4', color: '#5C3826' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Profile</span>
              <span className="settings-row-sublabel">Name, bio & avatar</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/account" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#EAE6F8', color: '#4A3298' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Account & Security</span>
              <span className="settings-row-sublabel">Authentication & session</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>
      </div>

      {/* Preferences Section */}
      <div className="settings-section-title">Preferences</div>
      <div className="settings-card">
        <Link href="/settings/appearance" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#FCE7F3', color: '#9D174D' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Appearance</span>
              <span className="settings-row-sublabel">Theme and date formatting</span>
            </div>
          </div>
          <div className="settings-row-right">
            <span>{themeLabel}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/notifications" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#FEF3C7', color: '#92400E' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Notifications</span>
              <span className="settings-row-sublabel">Emails, weekly digests & activity</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/privacy" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#E0F2FE', color: '#0369A1' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Privacy & Security</span>
              <span className="settings-row-sublabel">Default memory visibility & data control</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/ai" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#EDE9FE', color: '#6D28D9' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">AI Preferences</span>
              <span className="settings-row-sublabel">Tone of voice & suggestions</span>
            </div>
          </div>
          <div className="settings-row-right">
            <span>{aiToneLabel}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/collections" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#DCFCE7', color: '#15803D' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Collection Defaults</span>
              <span className="settings-row-sublabel">Your default space configurations</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>
      </div>

      {/* Data & Storage */}
      <div className="settings-section-title">Data & Info</div>
      <div className="settings-card">
        <Link href="/settings/storage" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#F1F5F9', color: '#475569' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Storage & Media</span>
              <span className="settings-row-sublabel">Usage and uploaded memories</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/help" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#F3F4F6', color: '#374151' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">Help & Support</span>
              <span className="settings-row-sublabel">Guides, FAQ & contact</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>

        <Link href="/settings/about" className="settings-row settings-row-interactive">
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#F3F4F6', color: '#374151' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label">About MemoryOS</span>
              <span className="settings-row-sublabel">Version 1.0.0</span>
            </div>
          </div>
          <div className="settings-row-right">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </div>
        </Link>
      </div>

      {/* Account Actions */}
      <div className="settings-card" style={{ marginTop: 'var(--space-6)' }}>
        <button
          type="button"
          className="settings-row settings-row-interactive"
          onClick={handleSignOut}
          style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
        >
          <div className="settings-row-left">
            <div className="settings-row-icon" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>
            <div className="settings-row-texts">
              <span className="settings-row-label" style={{ color: '#B91C1C' }}>Sign out</span>
              <span className="settings-row-sublabel">End your current session</span>
            </div>
          </div>
        </button>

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
              <span className="settings-row-sublabel">Permanently remove your account</span>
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