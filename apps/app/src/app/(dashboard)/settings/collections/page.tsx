'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCollections, useCurrentUser, useUpdateProfile } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export const dynamic = 'force-dynamic';

export default function GlobalCollectionsSettingsPage() {
  const { data: collections, loading: loadingCols, error: colsError, refetch: refetchCols } = useCollections();
  const { data: currentUser, refetch: refetchUser } = useCurrentUser();
  const { update, loading: saving } = useUpdateProfile();

  const [defaultCollectionId, setDefaultCollectionId] = useState<string | null>(null);
  const [defaultVisibility, setDefaultVisibility] = useState<'SHARED' | 'PRIVATE'>('SHARED');
  const [defaultMemberPermission, setDefaultMemberPermission] = useState<'CONTRIBUTOR' | 'VIEWER' | 'ADMIN'>('CONTRIBUTOR');
  const [defaultSharing, setDefaultSharing] = useState<'INVITE_ONLY' | 'LINK_SHARING' | 'PUBLIC'>('INVITE_ONLY');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.preferences) {
      if (currentUser.preferences.defaultCollectionId !== undefined) {
        setDefaultCollectionId(currentUser.preferences.defaultCollectionId);
      }
      if (currentUser.preferences.defaultMemoryVisibility) {
        setDefaultVisibility(currentUser.preferences.defaultMemoryVisibility);
      }
      if (currentUser.preferences.defaultMemberPermission) {
        setDefaultMemberPermission(currentUser.preferences.defaultMemberPermission as 'CONTRIBUTOR' | 'VIEWER' | 'ADMIN');
      }
      if (currentUser.preferences.defaultSharing) {
        setDefaultSharing(currentUser.preferences.defaultSharing as 'INVITE_ONLY' | 'LINK_SHARING' | 'PUBLIC');
      }
    }
  }, [currentUser]);

  const showSavedNotification = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleUpdatePreference = async (key: string, val: unknown, feedbackMsg: string) => {
    const nextPrefs = {
      ...(currentUser?.preferences || {}),
      [key]: val,
    };
    const result = await update({
      preferences: nextPrefs,
    });
    if (result) {
      refetchUser();
      showSavedNotification(feedbackMsg);
    }
  };

  const activeCollections = collections || [];

  return (
    <div className="settings-container">
      {/* Header */}
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Collections</h1>
          <p className="settings-subtitle">Global collection management & defaults</p>
        </div>
      </div>

      {/* Live Saved Toast */}
      {savedNotice && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {savedNotice}
        </div>
      )}

      {/* ─── 1. Manage Collections ───────────────────────────── */}
      <div className="settings-section-title">Manage Collections</div>
      <div className="settings-card">
        {loadingCols && activeCollections.length === 0 ? (
          <div className="settings-card-body">
            <LoadingState variant="cards" count={2} />
          </div>
        ) : colsError && activeCollections.length === 0 ? (
          <div className="settings-card-body">
            <ErrorState message={colsError.message || 'Failed to load collections'} onRetry={refetchCols} />
          </div>
        ) : activeCollections.length === 0 ? (
          <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-6) var(--space-4)' }}>
            <div style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-2)' }}>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto' }}>
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>
              No collections yet
            </div>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '4px', maxWidth: '280px', margin: '4px auto var(--space-4)' }}>
              Create a shared or personal collection to start preserving moments together.
            </p>
            <Link
              href="/collections"
              className="btn btn-primary"
              style={{ display: 'inline-flex', fontSize: 'var(--text-xs)', padding: '8px 16px', textDecoration: 'none' }}
            >
              Go to Collections
            </Link>
          </div>
        ) : (
          activeCollections.map((col) => (
            <Link
              key={col.id}
              href={`/collection/${col.id}/settings`}
              className="settings-row settings-row-interactive"
            >
              <div className="settings-row-left">
                <div className="settings-row-icon" style={{ background: '#F4ECE4', color: '#5C3826' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <div className="settings-row-texts">
                  <span className="settings-row-label">{col.title}</span>
                  <span className="settings-row-sublabel">
                    {col.memberCount} {col.memberCount === 1 ? 'member' : 'members'} · {col.memoryCount || 0} memories
                  </span>
                </div>
              </div>
              <div className="settings-row-right">
                <span>Settings</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
            </Link>
          ))
        )}
      </div>

      {/* ─── 2. Default Collection ───────────────────────────── */}
      <div className="settings-section-title">Default Collection</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${defaultCollectionId === null ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultCollectionId(null);
            handleUpdatePreference('defaultCollectionId', null, 'Default collection reset');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">None (Prompt on Creation)</span>
              <span className="settings-row-sublabel">Ask which collection to add new memories to every time</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultCollectionId === null && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        {activeCollections.map((col) => {
          const isSelected = defaultCollectionId === col.id;
          return (
            <div
              key={col.id}
              className={`settings-row settings-row-interactive ${isSelected ? 'settings-pill-option-selected' : ''}`}
              onClick={() => {
                setDefaultCollectionId(col.id);
                handleUpdatePreference('defaultCollectionId', col.id, `Default collection set to "${col.title}"`);
              }}
            >
              <div className="settings-row-left">
                <div className="settings-row-texts">
                  <span className="settings-row-label">{col.title}</span>
                  <span className="settings-row-sublabel">Automatically select this space for quick additions</span>
                </div>
              </div>
              <div className="settings-row-right">
                {isSelected && (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ─── 3. Default Memory Visibility ────────────────────── */}
      <div className="settings-section-title">Default Memory Visibility</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${defaultVisibility === 'SHARED' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultVisibility('SHARED');
            handleUpdatePreference('defaultMemoryVisibility', 'SHARED', 'Default visibility set to Shared');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Shared with Collection</span>
              <span className="settings-row-sublabel">Visible to all collaborators in the destination space</span>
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
          onClick={() => {
            setDefaultVisibility('PRIVATE');
            handleUpdatePreference('defaultMemoryVisibility', 'PRIVATE', 'Default visibility set to Private');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Private Only</span>
              <span className="settings-row-sublabel">Hidden from collaborators until you explicitly share it</span>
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

      {/* ─── 4. Default Member Permission ───────────────────── */}
      <div className="settings-section-title">Default Member Permission</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${defaultMemberPermission === 'CONTRIBUTOR' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultMemberPermission('CONTRIBUTOR');
            handleUpdatePreference('defaultMemberPermission', 'CONTRIBUTOR', 'Default permission set to Contributor');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Contributor (Recommended)</span>
              <span className="settings-row-sublabel">Invited members can upload memories and contribute to stories</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultMemberPermission === 'CONTRIBUTOR' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${defaultMemberPermission === 'VIEWER' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultMemberPermission('VIEWER');
            handleUpdatePreference('defaultMemberPermission', 'VIEWER', 'Default permission set to Viewer');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Viewer</span>
              <span className="settings-row-sublabel">Read-only access to view stories, wrappeds and memories</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultMemberPermission === 'VIEWER' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${defaultMemberPermission === 'ADMIN' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultMemberPermission('ADMIN');
            handleUpdatePreference('defaultMemberPermission', 'ADMIN', 'Default permission set to Admin');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Admin</span>
              <span className="settings-row-sublabel">Can manage members, invites and collection configurations</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultMemberPermission === 'ADMIN' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* ─── 5. Default Sharing ──────────────────────────────── */}
      <div className="settings-section-title">Default Sharing</div>
      <div className="settings-card">
        <div
          className={`settings-row settings-row-interactive ${defaultSharing === 'INVITE_ONLY' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultSharing('INVITE_ONLY');
            handleUpdatePreference('defaultSharing', 'INVITE_ONLY', 'Default sharing set to Invite Only');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Invite Only</span>
              <span className="settings-row-sublabel">Members must receive a unique invite code to join</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultSharing === 'INVITE_ONLY' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>

        <div
          className={`settings-row settings-row-interactive ${defaultSharing === 'LINK_SHARING' ? 'settings-pill-option-selected' : ''}`}
          onClick={() => {
            setDefaultSharing('LINK_SHARING');
            handleUpdatePreference('defaultSharing', 'LINK_SHARING', 'Default sharing set to Link Sharing');
          }}
        >
          <div className="settings-row-left">
            <div className="settings-row-texts">
              <span className="settings-row-label">Link Sharing</span>
              <span className="settings-row-sublabel">Anyone with the collection share link can view or request access</span>
            </div>
          </div>
          <div className="settings-row-right">
            {defaultSharing === 'LINK_SHARING' && (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* ─── Safety and Scope Notice ─────────────────────────── */}
      <div className="settings-card" style={{ background: 'rgba(59, 31, 56, 0.02)', borderColor: 'var(--color-border-subtle)' }}>
        <div className="settings-card-body">
          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'flex-start' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: '2px', flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0, lineHeight: 1.5 }}>
              Global defaults apply to <strong>newly created content and spaces</strong>. They do not alter or rewrite existing historical memories, stories, or wrappeds. Individual collections can override these settings at any time in their own settings tab.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
