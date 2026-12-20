'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useCurrentUser, useUpdateProfile } from '@/hooks/useData';
import { apiClient } from '@memoryos/api-client';
import { useUser } from '@clerk/nextjs';

export const dynamic = 'force-dynamic';

export default function ProfileSettingsPage() {
  const { data: currentUser, loading: userLoading, refetch } = useCurrentUser();
  const { user } = useUser();
  const { update, loading: saving, error: saveError } = useUpdateProfile();

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name || user?.fullName || '');
      setBio(currentUser.bio || '');
      setAvatarUrl(currentUser.avatarUrl || user?.imageUrl || null);
    } else if (user) {
      setName(user.fullName || user.firstName || '');
      setAvatarUrl(user.imageUrl || null);
    }
  }, [currentUser, user]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please select a valid image file');
      return;
    }

    setUploadingAvatar(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await apiClient.uploadAvatar(file);
      setAvatarUrl(res.avatarUrl);
      setSuccessMessage('Avatar uploaded successfully');
      refetch();
    } catch (err) {
      setErrorMessage('Failed to upload avatar. Please try again.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    const result = await update({
      name: name.trim(),
      bio: bio.trim() || null,
      avatarUrl: avatarUrl,
    });

    if (result) {
      setSuccessMessage('Profile updated successfully');
      refetch();
    } else if (saveError) {
      setErrorMessage(saveError.message || 'Failed to save profile');
    }
  };

  const initials = name?.[0]?.toUpperCase() || 'U';

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Profile</h1>
          <p className="settings-subtitle">Manage how you appear across MemoryOS</p>
        </div>
      </div>

      {successMessage && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {successMessage}
        </div>
      )}

      {(errorMessage || saveError) && (
        <div className="settings-toast-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {errorMessage || saveError?.message}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="settings-card">
          <div className="settings-card-body">
            {/* Avatar Section */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', marginBottom: 'var(--space-5)' }}>
              <div style={{ position: 'relative' }}>
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Avatar" className="settings-avatar-big" style={{ width: '76px', height: '76px' }} />
                ) : (
                  <div className="settings-avatar-big" style={{ width: '76px', height: '76px' }}>{initials}</div>
                )}
                {uploadingAvatar && (
                  <div style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    background: 'rgba(0,0,0,0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: 600
                  }}>
                    Uploading...
                  </div>
                )}
              </div>

              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarChange}
                  accept="image/*"
                  style={{ display: 'none' }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  style={{
                    background: 'var(--color-background-subtle)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    padding: '8px 14px',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                </button>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  JPG, PNG or WEBP. Max 10MB.
                </div>
              </div>
            </div>

            {/* Name input */}
            <div className="settings-input-group">
              <label className="settings-label" htmlFor="profile-name">Display Name</label>
              <input
                id="profile-name"
                className="settings-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
              />
            </div>

            {/* Email (read only) */}
            <div className="settings-input-group">
              <label className="settings-label" htmlFor="profile-email">Email Address</label>
              <input
                id="profile-email"
                className="settings-input"
                type="email"
                value={currentUser?.email || user?.emailAddresses?.[0]?.emailAddress || ''}
                readOnly
                disabled
                style={{ background: 'var(--color-background-subtle)', opacity: 0.7 }}
              />
              <span style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '3px', display: 'block' }}>
                Managed via your authentication account.
              </span>
            </div>

            {/* Bio textarea */}
            <div className="settings-input-group">
              <label className="settings-label" htmlFor="profile-bio">Bio</label>
              <textarea
                id="profile-bio"
                className="settings-textarea"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="A short note about yourself..."
                rows={3}
                maxLength={280}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                {bio.length}/280
              </div>
            </div>

            <button
              type="submit"
              className="settings-btn-primary"
              disabled={saving || uploadingAvatar || userLoading}
            >
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

