'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useCollection, useCollectionSettings, useCollectionMembers, useCollectionMemories, useUpdateCollectionSettings, useCollectionDeletionImpact, useDeleteCollection, invalidateCache } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { apiClient } from '@memoryos/api-client';
import type { CollectionSettings, CollectionSettingsResponse, CollectionDeletionImpact, ImportStatusResponse } from '@memoryos/api-client';
import { COLLECTION_CATEGORIES, defaultCoverFor, isCollectionCategory, type CollectionCategoryId } from '@/lib/collectionCategory';

export const dynamic = 'force-dynamic';

const SECTION_IDS = [
  { id: 'general', label: 'General' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'members', label: 'Members' },
  { id: 'permissions', label: 'Permissions' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'ai', label: 'AI' },
  { id: 'sources', label: 'Sources' },
  { id: 'danger', label: 'Danger Zone' },
];

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;

function AccessDenied({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/collections" className="settings-back-btn" aria-label="Back to Collections">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Access Denied</h1>
          <p className="settings-subtitle">You do not have permission to view this collection&apos;s settings</p>
        </div>
      </div>
      <div className="settings-card">
        <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)' }}>
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto' }}>
              <circle cx="24" cy="24" r="20" />
              <path d="M16 16l16 16M32 16L16 32" />
            </svg>
          </div>
          <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-base)', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 'var(--space-2)' }}>
            Restricted Access
          </h3>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', margin: 0 }}>
            You need to be a member of this collection to access its settings. Contact a collection owner if you believe this is an error.
          </p>
          {onRetry && (
            <button className="btn btn-secondary" onClick={onRetry} style={{ marginTop: 'var(--space-4)' }}>
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ValidateName(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Collection name is required';
  if (trimmed.length > MAX_NAME_LENGTH) return `Name must be ${MAX_NAME_LENGTH} characters or fewer`;
}

function ValidateDescription(value: string): string | undefined {
  if (value.length > MAX_DESCRIPTION_LENGTH) return `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer`;
}

function ValidateDate(value: string): string | undefined {
  if (!value) return;
  const d = new Date(value);
  if (isNaN(d.getTime())) return 'Please enter a valid date';
}

function normalizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/')) return url;
  return `/${url}`;
}

export default function CollectionSettingsPage() {
  const params = useParams();
  const id = params.id as string;

  const {
    data: collection,
    loading: collectionLoading,
    error: collectionError,
    refetch: refetchCollection,
  } = useCollection(id);

  const {
    data: settingsData,
    loading: settingsLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useCollectionSettings(id);

  const { update: updateSettings, loading: saving, error: saveError } = useUpdateCollectionSettings(id);

  const [activeSection, setActiveSection] = useState<string>('general');
  const [toast, setToast] = useState<string | null>(null);
  const saveSuccessRef = useRef(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handleHash = () => {
        const hash = window.location.hash.slice(1);
        if (hash) setActiveSection(hash);
      };
      handleHash();
      window.addEventListener('hashchange', handleHash);
      return () => window.removeEventListener('hashchange', handleHash);
    }
  }, []);

  useEffect(() => {
    if (activeSection) {
      const el = document.getElementById(activeSection);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activeSection]);

  useEffect(() => {
    if (saveSuccessRef.current) return;
    if (saveError) {
      showToast(saveError.message || 'Failed to save settings');
    }
    if (settingsError && collection) {
      showToast('Failed to load advanced settings');
    }
  }, [saveError, settingsError, collection, showToast]);

  // ── Form state (always called, before early returns) ──
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [startDate, setStartDate] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [category, setCategory] = useState<CollectionCategoryId | ''>('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [descError, setDescError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);

  // Sync form from API data
  useEffect(() => {
    if (settingsData) {
      const t = settingsData.title || collection.title || '';
      setName(t);
      setDesc(settingsData.description ?? '');
      setStartDate(settingsData.anniversaryDate || '');
      setCategory(isCollectionCategory(settingsData.settings?.category) ? settingsData.settings.category : '');
      setCategoryLabel(settingsData.settings?.categoryLabel || '');
    }
  }, [settingsData, collection]);

  const handleSaveGeneral = useCallback(async () => {
    const nameErr = ValidateName(name);
    const descErr = ValidateDescription(desc);
    const dateErr = ValidateDate(startDate);
    setNameError(nameErr || null);
    setDescError(descErr || null);
    setDateError(dateErr || null);
    if (nameErr || descErr || dateErr) return;
    if (category === 'custom' && !categoryLabel.trim()) {
      showToast('Name your custom category');
      return;
    }

    const trimmedName = name.trim();
    const trimmedDesc = desc.trim() || null;
    const dateVal = startDate || null;

    const payload: {
      title: string;
      description?: string | null;
      anniversaryDate?: string | null;
    } = {
      title: trimmedName,
    };
    if (trimmedDesc !== null) payload.description = trimmedDesc;
    if (dateVal) payload.anniversaryDate = dateVal;
    const categorySettings = category
      ? { category, categoryLabel: category === 'custom' ? categoryLabel.trim() : '' }
      : undefined;

    if (coverFile) {
      try {
        setUploadLoading(true);
        const coverResult = await apiClient.uploadCollectionCover(id, coverFile);
        payload.title = trimmedName;
        await updateSettings({
          title: trimmedName,
          description: trimmedDesc,
          anniversaryDate: dateVal,
          coverImageUrl: coverResult.coverImageUrl,
          ...(categorySettings ? { settings: categorySettings } : {}),
        });
      } catch (e: any) {
        showToast(e.message || 'Could not upload cover');
      } finally {
        setUploadLoading(false);
        setCoverFile(null);
      }
    } else {
      const result = await updateSettings({
        ...payload,
        ...(categorySettings ? { settings: categorySettings } : {}),
      });
      if (result) {
        saveSuccessRef.current = true;
        showToast('Settings saved');
        if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = setTimeout(() => {
          saveSuccessRef.current = false;
        }, 3000);
      }
    }
  }, [name, desc, startDate, coverFile, category, categoryLabel, id, updateSettings, showToast, collection]);

  const handleVisibilityChange = useCallback(async (value: 'SHARED' | 'PRIVATE') => {
    const result = await updateSettings({
      settings: { defaultVisibility: value },
    });
    if (result) {
      showToast('Privacy updated');
    }
  }, [updateSettings, showToast]);

  const handlePolicy = useCallback(async (patch: Partial<CollectionSettings>, message: string) => {
    const result = await updateSettings({ settings: patch });
    if (result) showToast(message);
  }, [updateSettings, showToast]);

  const handleMute = useCallback(async (muteRoutine: boolean) => {
    try {
      await apiClient.setCollectionMute(id, muteRoutine);
      showToast(muteRoutine ? 'Routine updates muted' : 'Routine updates on');
      refetchSettings();
    } catch (e: unknown) {
      const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      showToast(message || 'Could not update notifications');
    }
  }, [id, showToast, refetchSettings]);

  const handleAITone = useCallback(async (tone: string) => {
    const result = await updateSettings({
      settings: { aiDirectives: { toneOverride: tone === 'default' ? undefined : tone } },
    });
    if (result) {
      showToast('AI tone updated');
    }
  }, [updateSettings, showToast]);

  // ── Early returns (after all hooks) ──
  if (collectionLoading && !collection) return <LoadingState variant="full" />;
  if (collectionError && !collection) {
    if (collectionError.status === 403) {
      return <AccessDenied onRetry={refetchCollection} />;
    }
    return (
      <div className="settings-container">
        <div className="settings-header">
          <Link href="/collections" className="settings-back-btn" aria-label="Back to Collections">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <div className="settings-title-group">
            <h1 className="settings-title">Collection Not Found</h1>
            <p className="settings-subtitle">This collection may have been deleted or the link is invalid</p>
          </div>
        </div>
        <div className="settings-card">
          <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)' }}>
            <ErrorState message={collectionError.message || 'We couldn\'t find this collection.'} onRetry={refetchCollection} />
          </div>
        </div>
      </div>
    );
  }
  if (!collection) return null;

  const isOwner = settingsData?.isOwner ?? collection.viewer?.role === 'OWNER';
  const viewerRole = settingsData?.role || collection.viewer?.role;
  const isMember = !!viewerRole && viewerRole !== 'GUEST';

  if (!isMember) {
    return <AccessDenied onRetry={refetchCollection} />;
  }

  const uploadedCover = normalizeUrl(settingsData?.coverImageUrl || collection.coverImageUrl);
  const coverUrl = uploadedCover || defaultCoverFor(category || collection.category, id);
  const title = settingsData?.title || collection.title || 'Collection';
  const description = settingsData?.description ?? collection.description ?? '';
  const anniversaryDate = settingsData?.anniversaryDate || collection.anniversaryDate || '';
  const memberCount = settingsData?.memberCount ?? collection.memberCount ?? collection.members?.length ?? 0;

  const settings = settingsData?.settings || {} as CollectionSettings;

  return (
    <div className="settings-container">
      {/* Header */}
      <div className="settings-header">
        <Link href={`/collection/${id}`} className="settings-back-btn" aria-label="Back to collection">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title">Collection Settings</h1>
          <p className="settings-subtitle">Manage {title}</p>
        </div>
      </div>

      {/* Collection Identity Card */}
      <div className="settings-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ height: '100px', background: coverUrl ? `url(${coverUrl}) center/cover` : 'linear-gradient(135deg, var(--color-secondary-peach), var(--color-primary-accent))', position: 'relative' }}>
          {!coverUrl && (
            <div style={{
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '48px', opacity: 0.3,
            }}>
              {title.slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>
        <div style={{ padding: 'var(--space-4)', marginTop: '-28px', display: 'flex', alignItems: 'flex-end', gap: 'var(--space-3)' }}>
          <div style={{
            width: '56px', height: '56px', borderRadius: 'var(--radius-full)', background: coverUrl ? `url(${coverUrl}) center/cover` : 'var(--color-primary)',
            border: '3px solid var(--color-white)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontFamily: 'var(--font-heading)', fontSize: 'var(--text-lg)', fontWeight: 700,
          }}>
            {title.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ paddingBottom: '4px', flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.2 }}>
              {title}
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
              {memberCount} {memberCount === 1 ? 'member' : 'members'} · {collection.memoryCount || 0} memories
            </div>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="settings-toast-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {toast}
        </div>
      )}

      {/* Section Navigation */}
      <nav className="settings-section-nav" aria-label="Settings sections">
        {SECTION_IDS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className={`settings-section-link${activeSection === s.id ? ' settings-section-link-active' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              setActiveSection(s.id);
              const el = document.getElementById(s.id);
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            {s.label}
          </a>
        ))}
      </nav>

      {/* ── General ─────────────────────────────── */}
      <section id="general" className="settings-section">
        <div className="settings-section-title">General</div>
        <div className="settings-card">
          {settingsData && isOwner && (
            <form
              onSubmit={(e) => { e.preventDefault(); void handleSaveGeneral(); }}
            >
              <div className="settings-card-body">
                <div className="settings-input-group">
                  <label className="settings-label" htmlFor="col-name">Collection Name *</label>
                  <input
                    id="col-name"
                    type="text"
                    className="settings-input"
                    value={name}
                    maxLength={MAX_NAME_LENGTH + 5}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    disabled={saving || uploadLoading}
                  />
                  {nameError && <span style={{ fontSize: 'var(--text-xs)', color: '#DC2626', marginTop: '2px', display: 'block' }}>{nameError}</span>}
                </div>
                <div className="settings-input-group">
                  <span className="settings-label">Category</span>
                  <div className="clib-choice">
                    {COLLECTION_CATEGORIES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={category === item.id ? 'clib-choice-on' : ''}
                        aria-pressed={category === item.id}
                        onClick={() => setCategory(item.id)}
                        disabled={saving || uploadLoading}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  {category === 'custom' && (
                    <input
                      className="settings-input"
                      value={categoryLabel}
                      maxLength={24}
                      placeholder="Category name"
                      onChange={(e) => setCategoryLabel(e.target.value)}
                      disabled={saving || uploadLoading}
                      style={{ marginTop: '8px' }}
                    />
                  )}
                  <p style={{ margin: '6px 0 0', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                    The default cover follows this category until you upload a photo.
                  </p>
                </div>
                <div className="settings-input-group">
                  <label className="settings-label" htmlFor="col-desc">Description</label>
                  <textarea
                    id="col-desc"
                    className="settings-input"
                    rows={3}
                    value={desc}
                    maxLength={MAX_DESCRIPTION_LENGTH + 5}
                    onChange={(e) => {
                      setDesc(e.target.value);
                      if (descError) setDescError(null);
                    }}
                    disabled={saving || uploadLoading}
                    style={{ resize: 'vertical', minHeight: '80px' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                    {descError && <span style={{ fontSize: 'var(--text-xs)', color: '#DC2626' }}>{descError}</span>}
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginLeft: 'auto' }}>{desc.length}/{MAX_DESCRIPTION_LENGTH}</span>
                  </div>
                </div>
                <div className="settings-input-group" style={{ marginBottom: 0 }}>
                  <label className="settings-label" htmlFor="col-date">Start Date</label>
                  <input
                    id="col-date"
                    type="date"
                    className="settings-input"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (dateError) setDateError(null);
                    }}
                    disabled={saving || uploadLoading}
                  />
                  {dateError && <span style={{ fontSize: 'var(--text-xs)', color: '#DC2626', marginTop: '2px', display: 'block' }}>{dateError}</span>}
                </div>
                <div className="settings-input-group" style={{ marginBottom: 0 }}>
                  <label className="settings-label">Cover Photo</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                    {coverUrl && (
                      <img src={coverUrl} alt="Cover" style={{ width: '64px', height: '64px', borderRadius: 'var(--radius-md)', objectFit: 'cover' }} />
                    )}
                    <label
                      className="btn btn-secondary"
                      style={{ cursor: 'pointer', display: 'inline-flex', fontSize: 'var(--text-xs)', padding: '8px 16px', textDecoration: 'none' }}
                    >
                      {coverFile ? 'Change Photo' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (!file.type.startsWith('image/')) {
                              showToast('Please upload an image file');
                              return;
                            }
                            if (file.size > 5 * 1024 * 1024) {
                              showToast('Image must be under 5MB');
                              return;
                            }
                            setCoverFile(file);
                          }
                        }}
                        disabled={saving || uploadLoading}
                      />
                    </label>
                    {coverFile && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setCoverFile(null)}
                        disabled={saving || uploadLoading}
                        style={{ fontSize: 'var(--text-xs)', padding: '8px 16px' }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving || uploadLoading || (coverFile === null && !name.trim() && !desc.trim() && !startDate)}
                    style={{ minWidth: '120px' }}
                  >
                    {(saving || uploadLoading) ? 'Saving\u2026' : 'Save Changes'}
                  </button>
                  {(saving || uploadLoading) && (
                    <span style={{ alignSelf: 'center', fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>Saving changes\u2026</span>
                  )}
                </div>
              </div>
            </form>
          )}
          {(!isOwner || !settingsData) && (
            <div className="settings-card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <GeneralDisplayRow label="Collection Name" value={title} />
                <GeneralDisplayRow label="Description" value={description || 'No description'} />
                <GeneralDisplayRow label="Start Date" value={anniversaryDate ? new Date(anniversaryDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'Not set'} />
                {coverUrl && (
                  <div>
                    <div className="settings-label">Cover Photo</div>
                    <img src={coverUrl} alt="Cover" style={{ width: '128px', height: '80px', borderRadius: 'var(--radius-md)', objectFit: 'cover' }} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Privacy ─────────────────────────────── */}
      <section id="privacy" className="settings-section">
        <div className="settings-section-title">Privacy</div>
        <div className="settings-card">
          {isOwner && settingsData ? (
            <div className="settings-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <div className="settings-label">Default Visibility</div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: '4px 0 var(--space-3)' }}>
                  Default visibility for new memories in this collection
                </p>
                <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                  {(['SHARED', 'PRIVATE'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => void handleVisibilityChange(v)}
                      disabled={saving}
                      style={{
                        background: settings.defaultVisibility === v ? 'var(--color-primary)' : 'var(--color-white)',
                        color: settings.defaultVisibility === v ? 'var(--color-white)' : 'var(--color-text-primary)',
                        borderColor: settings.defaultVisibility === v ? 'var(--color-primary)' : 'var(--color-border-subtle)',
                        opacity: saving ? 0.6 : 1,
                      }}
                    >
                      {v === 'SHARED' ? 'Shared with Members' : 'Private Only'}
                    </button>
                  ))}
                </div>
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0 }}>This collection is not public. Only members can see it.</p>
              <PolicyToggle
                label="Include comments in exports"
                hint="Off by default. Turn on only when an export should contain discussion."
                checked={settings.exportIncludeComments === true}
                disabled={saving}
                onChange={(checked) => void handlePolicy({ exportIncludeComments: checked }, 'Export privacy updated')}
              />
              <PolicyToggle
                label="Include source evidence in exports"
                hint="Imported evidence stays out unless you explicitly include it."
                checked={settings.exportIncludeEvidence === true}
                disabled={saving}
                onChange={(checked) => void handlePolicy({ exportIncludeEvidence: checked }, 'Export privacy updated')}
              />
            </div>
          ) : (
            <div className="settings-card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <GeneralDisplayRow label="Default Visibility" value={settings.defaultVisibility === 'PRIVATE' ? 'Private Only' : 'Shared with Members'} />
                <GeneralDisplayRow label="Public" value="No" />
                <GeneralDisplayRow label="Comments in exports" value={settings.exportIncludeComments === true ? 'Included' : 'Excluded'} />
                <GeneralDisplayRow label="Evidence in exports" value={settings.exportIncludeEvidence === true ? 'Included' : 'Excluded'} />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Members ─────────────────────────────── */}
      <section id="members" className="settings-section">
        <div className="settings-section-title">Members</div>
        <p style={{ fontSize: 'var(--text-sm)', marginTop: 0 }}>
          <Link href={`/collection/${id}/members`}>Manage roles, invites, and removal on the Members tab.</Link>
        </p>
        <MembersList collectionId={id} isOwner={isOwner} />
      </section>

      {/* ── Permissions ─────────────────────────── */}
      <section id="permissions" className="settings-section">
        <div className="settings-section-title">Permissions</div>
        <div className="settings-card">
          <div className="settings-card-body">
            <p style={{ fontSize: 'var(--text-sm)', marginTop: 0 }}>Owner, Editor, Contributor, and Viewer. Fixed capabilities stay in the role. These switches are the only choices.</p>
            <ul style={{ margin: '0 0 var(--space-3)', paddingLeft: '1.1rem', fontSize: 'var(--text-sm)' }}>
              <li>Owner: privacy, roles, removal, transfer, deletion, and uploads.</li>
              <li>Editor: publish the story, review suggestions, create polls, and upload while member uploads are allowed.</li>
              <li>Contributor: their own side, comments, story suggestions, and upload while member uploads are allowed.</li>
              <li>Viewer: read within the visibility you set. Viewers cannot upload.</li>
            </ul>
            {isOwner && settingsData ? (
              <>
                <PolicyToggle label="Editors may invite" hint="On by default." checked={settings.editorCanInvite !== false} disabled={saving} onChange={(checked) => void handlePolicy({ editorCanInvite: checked }, 'Permissions updated')} />
                <PolicyToggle label="Contributors may request contributions" hint="Off by default." checked={settings.contributorCanRequest === true} disabled={saving} onChange={(checked) => void handlePolicy({ contributorCanRequest: checked }, 'Permissions updated')} />
                <PolicyToggle label="Contributors may create polls" hint="Off by default." checked={settings.contributorCanCreatePolls === true} disabled={saving} onChange={(checked) => void handlePolicy({ contributorCanCreatePolls: checked }, 'Permissions updated')} />
                <PolicyToggle label="Viewers may comment" hint="Off by default." checked={settings.viewerCanComment === true} disabled={saving} onChange={(checked) => void handlePolicy({ viewerCanComment: checked }, 'Permissions updated')} />
                <PolicyToggle label="Viewers may vote" hint="Off by default." checked={settings.viewerCanVote === true} disabled={saving} onChange={(checked) => void handlePolicy({ viewerCanVote: checked }, 'Permissions updated')} />
              </>
            ) : (
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>Your role is {viewerRole || 'member'}. Only the owner can change these permissions.</p>
            )}
          </div>
        </div>
      </section>

      <section id="notifications" className="settings-section">
        <div className="settings-section-title">Notifications</div>
        <div className="settings-card">
          <div className="settings-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            <PolicyToggle
              label="Mute routine activity"
              hint="Access, role, and removal alerts still arrive."
              checked={settingsData?.muteRoutine === true}
              disabled={saving}
              onChange={(checked) => void handleMute(checked)}
            />
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0 }}>
              Account-wide push stays in notification settings.
            </p>
          </div>
        </div>
      </section>

      {/* ── AI ──────────────────────────────────── */}
      <section id="ai" className="settings-section">
        <div className="settings-section-title">AI</div>
        <div className="settings-card">
          {isOwner && settingsData ? (
            <div className="settings-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <div className="settings-label">AI Tone</div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: '4px 0 var(--space-3)' }}>
                  Overrides the global AI tone for this collection's story generation
                </p>
                <select
                  className="settings-input"
                  style={{ width: '100%', maxWidth: '240px' }}
                  value={settings.aiDirectives?.toneOverride || 'default'}
                  onChange={(e) => void handleAITone(e.target.value)}
                  disabled={saving}
                >
                  <option value="default">Default (collection tone)</option>
                  <option value="warm">Warm</option>
                  <option value="nostalgic">Nostalgic</option>
                  <option value="concise">Concise</option>
                  <option value="poetic">Poetic</option>
                </select>
              </div>
              <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
                <div className="settings-row" style={{ cursor: 'default' }}>
                  <div className="settings-row-left">
                    <div className="settings-row-icon" style={{ background: '#F4ECE4', color: '#5C3826' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                      </svg>
                    </div>
                    <div className="settings-row-texts">
                      <span className="settings-row-label">Custom Prompt Rules</span>
                      <span className="settings-row-sublabel">
                        {settings.aiDirectives?.customPromptRules?.length
                          ? `${settings.aiDirectives.customPromptRules.length} rule(s)`
                          : 'No custom rules'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.4 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Story Style
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      Emotional, Cinematic, Natural, Minimal
                    </div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--color-text-muted)' }}>
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '4px', marginLeft: '24px' }}>Coming soon</p>
              </div>
              <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.4 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      Story Perspective
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      We, First Person, Third Person
                    </div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--color-text-muted)' }}>
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '4px', marginLeft: '24px' }}>Coming soon</p>
              </div>
              <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.4 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      AI Memory Suggestions
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      Automatically suggest memories for story creation
                    </div>
                  </div>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--color-text-muted)' }}>
                    <circle cx="12" cy="12" r="10" />
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '4px', marginLeft: '24px' }}>Coming soon</p>
              </div>
            </div>
          ) : (
            <div className="settings-card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <GeneralDisplayRow label="AI Tone" value={settings.aiDirectives?.toneOverride || 'Default (collection tone)'} />
                <GeneralDisplayRow label="Custom Prompt Rules" value={settings.aiDirectives?.customPromptRules?.length ? `${settings.aiDirectives.customPromptRules.length} rule(s)` : 'No custom rules'} />
                <GeneralDisplayRow label="Story Style" value="Coming soon" />
                <GeneralDisplayRow label="Story Perspective" value="Coming soon" />
                <GeneralDisplayRow label="AI Memory Suggestions" value="Coming soon" />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Sources ─────────────────────────────── */}
      <section id="sources" className="settings-section">
        <div className="settings-section-title">Sources</div>
        <SourcesList collectionId={id} isOwner={isOwner} />
      </section>

      {/* ── Danger Zone ─────────────────────────── */}
      <section id="danger" className="settings-section">
        <div className="settings-section-title">Danger Zone</div>
        <DangerZone
          collectionId={id}
          collectionTitle={title}
          isOwner={isOwner}
          onToast={showToast}
        />
      </section>
    </div>
  );
}

/**
 * Final confirmation for collection deletion.
 *
 * Shows the real, server-calculated impact, requires the literal DELETE token,
 * and only then calls the destructive endpoint. Reported warnings are shown
 * before leaving the page so a partial cleanup is never hidden.
 */
function DeleteCollectionDialog({
  collectionId,
  collectionTitle,
  impact,
  onCancel,
}: {
  collectionId: string;
  collectionTitle: string;
  impact: CollectionDeletionImpact | null;
  onCancel: () => void;
}) {
  const { remove, loading: deleting, error } = useDeleteCollection(collectionId);
  const [confirmation, setConfirmation] = useState('');
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[] | null>(null);

  useEffect(() => {
    if (error) {
      setFatalError(
        error.message || 'We could not delete this collection. Nothing was confirmed as deleted — please try again.',
      );
    }
  }, [error]);

  const canDelete = confirmation === 'DELETE' && !deleting;
  const impactRows = (impact?.items || []).filter((item) => item.count > 0);

  async function confirmDelete() {
    if (!canDelete) return;
    setFatalError(null);

    const result = await remove('DELETE');
    if (!result) return; // surfaced through the error effect above

    if (result.warnings.length > 0) {
      setWarnings(result.warnings);
      return;
    }
    window.location.href = '/collections';
  }

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm collection deletion">
      <div className="modal" style={{ maxWidth: '460px' }}>
        <div className="modal-title">Delete “{collectionTitle}”?</div>
        <p className="modal-text">
          This permanently deletes the collection and everything listed below. It cannot be undone.
        </p>

        {impact === null ? (
          <p className="modal-text">Calculating exactly what will be deleted…</p>
        ) : impactRows.length === 0 ? (
          <p className="modal-text">This collection is empty — only the collection itself is removed.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxHeight: '220px', overflowY: 'auto' }}>
            {impactRows.map((item) => (
              <div
                key={item.key}
                style={{
                  padding: 'var(--space-2) var(--space-3)',
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: '#B91C1C' }}>
                  {item.label} — {item.count}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: '2px' }}>{item.description}</div>
              </div>
            ))}
          </div>
        )}

        {fatalError && (
          <div
            role="alert"
            style={{
              padding: 'var(--space-3)',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-xs)',
              color: '#B91C1C',
            }}
          >
            {fatalError}
          </div>
        )}

        {warnings && (
          <div
            style={{
              padding: 'var(--space-3)',
              background: '#FFFBEB',
              border: '1px solid #FDE68A',
              borderRadius: 'var(--radius-md)',
              fontSize: 'var(--text-xs)',
              color: '#92400E',
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 'var(--space-1)' }}>Collection deleted, with warnings</div>
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        )}

        {warnings ? (
          <div className="modal-actions">
            <button type="button" className="btn btn-primary" onClick={() => { window.location.href = '/collections'; }}>
              Continue
            </button>
          </div>
        ) : (
          <>
            <div className="settings-input-group">
              <span className="settings-label">
                Type <strong>DELETE</strong> to confirm
              </span>
              <input
                type="text"
                className="settings-input"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                spellCheck={false}
                disabled={deleting}
                aria-label="Type DELETE to confirm collection deletion"
              />
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={!canDelete}>
                {deleting ? 'Deleting…' : 'Delete Collection'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Collection Danger Zone.
 *
 * Only actions the backend actually supports are exposed:
 *   - Delete Collection → DELETE /api/collections/:id (real owner only, typed DELETE)
 *   - Leave Collection  → POST   /api/collections/:id/leave (members only; owners cannot leave)
 *
 * There is intentionally NO "Archive Collection" action: no archived state
 * exists anywhere in the schema or API, so offering one would be a fake control.
 *
 * A regular member can never delete the collection — the server enforces
 * ownership and this UI does not even render the destructive control for them.
 */
function DangerZone({
  collectionId,
  collectionTitle,
  isOwner,
  onToast,
}: {
  collectionId: string;
  collectionTitle: string;
  isOwner: boolean;
  onToast: (message: string) => void;
}) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Real, server-calculated impact. Only fetched for owners.
  const { data: impact } = useCollectionDeletionImpact(collectionId, isOwner);

  async function leave() {
    setLeaving(true);
    try {
      await apiClient.leaveCollection(collectionId);
      invalidateCache(`collection:${collectionId}`);
      invalidateCache(`members:collection:${collectionId}`);
      invalidateCache('collections:list');
      invalidateCache('home');
      window.location.href = '/collections';
    } catch (e: any) {
      onToast(e.message || 'Could not leave');
      setConfirmLeave(false);
    } finally {
      setLeaving(false);
    }
  }

  const impactRows = (impact?.items || []).filter((item) => item.count > 0);

  return (
    <>
      <div className="settings-card">
        <div className="settings-card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {isOwner ? (
            <div
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)',
                padding: 'var(--space-3)', background: '#FEF2F2', borderRadius: 'var(--radius-md)', border: '1px solid #FECACA',
              }}
            >
              <div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600, color: '#B91C1C' }}>
                  Delete Collection
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: '2px' }}>
                  Permanently removes this collection and everything inside it
                </div>
                {impactRows.length > 0 && (
                  <div style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: '4px', opacity: 0.9 }}>
                    {impactRows.map((item) => `${item.count} ${item.label.toLowerCase()}`).join(' · ')}
                  </div>
                )}
              </div>
              <button type="button" className="btn btn-danger" onClick={() => setShowDelete(true)}>
                Delete
              </button>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)',
                  padding: 'var(--space-3)', background: '#FEF2F2', borderRadius: 'var(--radius-md)', border: '1px solid #FECACA',
                }}
              >
                <div>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600, color: '#B91C1C' }}>
                    Leave Collection
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: '2px' }}>
                    Remove yourself from this collection
                  </div>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmLeave(true)}>
                  Leave
                </button>
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0 }}>
                Deleting a collection is reserved for its owner. If this collection should be removed, contact the owner.
              </p>
            </>
          )}
        </div>
      </div>

      {confirmLeave && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Confirm leaving collection">
          <div className="modal">
            <div className="modal-title">Leave this collection?</div>
            <p className="modal-text">
              You will lose access to <strong>{collectionTitle}</strong> and its memories. The collection and its content
              stay intact for the other members, and you can be invited again later.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmLeave(false)} disabled={leaving}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={leave} disabled={leaving}>
                {leaving ? 'Leaving…' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDelete && (
        <DeleteCollectionDialog
          collectionId={collectionId}
          collectionTitle={collectionTitle}
          impact={impact || null}
          onCancel={() => setShowDelete(false)}
        />
      )}
    </>
  );
}


function MembersList({ collectionId, isOwner }: { collectionId: string; isOwner: boolean }) {
  const { data: membersData, loading, error, refetch } = useCollectionMembers(collectionId);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  if (loading && !membersData) return <LoadingState variant="list" />;
  if (error && !membersData) return <ErrorState message={error.message || 'Failed to load members'} onRetry={refetch} />;

  const members = membersData?.data || [];

  async function removeMember(userId: string) {
    setBusy(userId);
    try {
      await apiClient.removeCollectionMember(collectionId, userId);
      invalidateCache(`collection:${collectionId}`);
      invalidateCache(`members:collection:${collectionId}`);
      refetch();
      showToast('Member removed');
    } catch (e: any) {
      showToast(e.message || 'Could not remove member');
    } finally {
      setBusy(null);
    }
  }

  async function sendInvite() {
    setBusy('invite');
    try {
      await apiClient.createCollectionInvite(collectionId);
      invalidateCache(`members:collection:${collectionId}`);
      showToast('Invite sent');
    } catch (e: any) {
      showToast(e.message || 'Could not send invite');
    } finally {
      setBusy(null);
    }
  }

  if (members.length === 0) {
    return (
      <div className="settings-card">
        <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)' }}>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', margin: 0 }}>
            No members yet
          </p>
          {isOwner && (
            <button className="btn btn-primary" onClick={sendInvite} disabled={busy === 'invite'} style={{ marginTop: 'var(--space-4)' }}>
              Invite Member
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="settings-card">
      <div className="settings-card-body">
        {isOwner && (
          <button className="btn btn-primary" onClick={sendInvite} disabled={busy === 'invite'} style={{ marginBottom: 'var(--space-4)', fontSize: 'var(--text-xs)' }}>
            Invite Member
          </button>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          {members.map((m) => (
            <div key={m.userId} style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: 'var(--space-3)', background: 'var(--color-background-subtle)',
              borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-subtle)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: 'var(--radius-full)',
                  background: 'var(--color-secondary-peach)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 600, fontSize: 'var(--text-sm)', flexShrink: 0, overflow: 'hidden',
                }}>
                  {m.avatarUrl ? (
                    <img src={m.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    (m.displayName || '?').slice(0, 1).toUpperCase()
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m.displayName || 'Unknown'}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    <span style={{
                      display: 'inline-block', padding: '1px 6px', borderRadius: '999px', fontSize: '10px', fontWeight: 600,
                      background: m.role === 'OWNER' ? 'var(--color-secondary-peach)' : 'var(--color-gray-100)',
                      color: m.role === 'OWNER' ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                      marginRight: 'var(--space-2)', textTransform: 'uppercase',
                    }}>
                      {m.role}
                    </span>
                    {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Joined recently'}
                  </div>
                </div>
              </div>
              {isOwner && m.role !== 'OWNER' && (
                <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                  <button className="btn btn-secondary" onClick={() => showToast('Role change coming soon')} disabled style={{ fontSize: 'var(--text-xs)', padding: '6px 12px', opacity: 0.4 }}>
                    Change Role
                  </button>
                  <button className="btn btn-secondary" onClick={() => removeMember(m.userId)} disabled={busy === m.userId} style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}>
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        {toast && (
          <div className="settings-toast-success" style={{ marginTop: 'var(--space-3)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

function SourcesList({ collectionId, isOwner }: { collectionId: string; isOwner: boolean }) {
  const { data: memoriesData, loading: memoriesLoading, error: memoriesError } = useCollectionMemories(collectionId);
  const [imports, setImports] = useState<Array<{
    id: string;
    data: Record<string, unknown>;
    statusData: ImportStatusResponse | null;
  }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    async function loadImports() {
      if (memoriesLoading || !memoriesData) return;
      setLoading(true);
      setError(null);
      try {
        const sourceImportIds = [...new Set(memoriesData.map((m: any) => m.sourceImportId).filter(Boolean))];
        if (sourceImportIds.length === 0) {
          setImports([]);
          return;
        }
        const results = await Promise.all(
          sourceImportIds.map(async (importId) => {
            try {
              const [data, status] = await Promise.all([
                apiClient.getImport(importId),
                apiClient.getImportStatus(importId),
              ]);
              return { id: importId, data: data || {}, statusData: status || null };
            } catch {
              return { id: importId, data: {}, statusData: null };
            }
          }),
        );
        setImports(results.filter((r) => r.data && Object.keys(r.data).length > 0));
      } catch (e: any) {
        setError(e.message || 'Failed to load sources');
      } finally {
        setLoading(false);
      }
    }
    void loadImports();
  }, [memoriesData, memoriesLoading]);

  if (memoriesLoading && !memoriesData) return <LoadingState variant="list" />;
  if (memoriesError && !memoriesData) return <ErrorState message={memoriesError.message || 'Failed to load sources'} />;

  const hasSourceImports = memoriesData?.some((m: any) => m.sourceImportId);

  if (!hasSourceImports && !loading) {
    return (
      <div className="settings-card">
        <div className="settings-card-body" style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)' }}>
          <div style={{ marginBottom: 'var(--space-4)' }}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ margin: '0 auto' }}>
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', margin: '0 0 var(--space-4)' }}>
            No linked sources yet
          </p>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', margin: 0 }}>
            Import memories from chat, email, or documents to connect data sources
          </p>
        </div>
      </div>
    );
  }

  if (loading && imports.length === 0) return <LoadingState variant="list" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="settings-card">
      <div className="settings-card-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {imports.map(({ id, data, statusData }) => {
            const status = (statusData as any)?.status || 'UNKNOWN';
            const jobs = (statusData as any)?.jobs || [];
            const isProcessing = jobs.some((j: any) => j.status === 'PROCESSING') || ['PARSING', 'CHUNKING', 'ANALYZING', 'MERGING', 'SCORING'].includes(status);
            const createdAt = (data as any)?.createdAt;
            const sourceType = (data as any)?.sourceType || (data as any)?.type || 'File';
            const importName = (data as any)?.name || (data as any)?.title || (data as any)?.fileName || 'Import';
            const errorMsg = (statusData as any)?.errorMessage;

            return (
              <div key={id} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: 'var(--space-3)', background: 'var(--color-background-subtle)',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-subtle)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
                  <div style={{
                    width: '40px', height: '40px', borderRadius: 'var(--radius-md)',
                    background: isProcessing ? '#FEF3C7' : '#E0F2FE',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    {isProcessing ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                    ) : errorMsg ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                      </svg>
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {importName}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                      <span style={{ marginRight: 'var(--space-2)' }}>{sourceType}</span>
                      <span style={{ marginRight: 'var(--space-2)' }}>·</span>
                      <span>{isProcessing ? 'Processing' : errorMsg ? 'Error' : status}</span>
                      <span style={{ marginRight: 'var(--space-2)' }}>·</span>
                      <span>{createdAt ? new Date(createdAt).toLocaleDateString() : 'Recent'}</span>
                    </div>
                    {errorMsg && (
                      <div style={{ fontSize: 'var(--text-xs)', color: '#DC2626', marginTop: '2px' }}>{errorMsg}</div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-2)', flexShrink: 0 }}>
                  <a
                    href={`/collections/${collectionId}/add-memory`}
                    className="btn btn-secondary"
                    style={{ fontSize: 'var(--text-xs)', padding: '6px 12px', textDecoration: 'none' }}
                  >
                    View
                  </a>
                  {isOwner && !isProcessing && !errorMsg && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={async () => {
                        try {
                          setLoading(true);
                          await apiClient.retryImportAnalysis(id);
                          showToast('Reprocessing started');
                        } catch (e: any) {
                          showToast(e.message || 'Reprocessing failed');
                        } finally {
                          setLoading(false);
                        }
                      }}
                      disabled={loading}
                      style={{ fontSize: 'var(--text-xs)', padding: '6px 12px' }}
                    >
                      Reprocess
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {memoriesData && memoriesData.filter((m: any) => !m.sourceImportId).length > 0 && (
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-3)', marginBottom: 0 }}>
            {memoriesData.filter((m: any) => !m.sourceImportId).length} manual {memoriesData.filter((m: any) => !m.sourceImportId).length === 1 ? 'memory' : 'memories'} (not from an import)
          </p>
        )}
        {toast && (
          <div className="settings-toast-success" style={{ marginTop: 'var(--space-3)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

function GeneralDisplayRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'var(--space-2) 0' }}>
      <span className="settings-row-sublabel">{label}</span>
      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)', fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function PolicyToggle({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)', borderTop: '1px solid var(--color-border-subtle)', paddingTop: 'var(--space-4)' }}>
      <div>
        <div style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>{label}</div>
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: '2px' }}>{hint}</div>
      </div>
      <label className="settings-toggle">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
        <span className="settings-toggle-slider" />
      </label>
    </div>
  );
}

function PermissionRow({ label, allowed }: { label: string; allowed: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-2) 0' }}>
      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-primary)' }}>{label}</span>
      <span style={{
        fontSize: 'var(--text-xs)', fontWeight: 600,
        color: allowed ? '#15803D' : '#991B1B',
        background: allowed ? '#DCFCE7' : '#FEE2E2',
        padding: '2px 8px', borderRadius: '999px',
      }}>
        {allowed ? 'Allowed' : 'Not Allowed'}
      </span>
    </div>
  );
}
