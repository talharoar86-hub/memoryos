'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiClient } from '@memoryos/api-client';
import { useRelationship } from '@/contexts/RelationshipContext';
import { useCollections, invalidateCache } from '@/hooks/useData';
import { CategoryMark } from '@/components/collection/CategoryMark';
import { InteractiveFolder } from '@/components/InteractiveFolder';
import { COLLECTION_CATEGORIES, collectionBannerSrc, type CollectionCategoryId } from '@/lib/collectionCategory';

type CreateMode = 'hub' | 'collection' | 'created' | null;

interface CreateFlowValue {
  openHub: () => void;
  openNewCollection: () => void;
}

const CreateFlowContext = createContext<CreateFlowValue | null>(null);

export function useCreateFlow() {
  const ctx = useContext(CreateFlowContext);
  if (!ctx) throw new Error('useCreateFlow must be used within CreateFlowProvider');
  return ctx;
}

function collectionIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/collection\/([^/]+)/);
  return match?.[1] || null;
}

export function CreateFlowProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { relationships, refetch } = useRelationship();
  const [mode, setMode] = useState<CreateMode>(null);
  const { data: collections } = useCollections(mode !== null);
  const activeCollectionId = collectionIdFromPath(pathname);
  const [name, setName] = useState('');
  const [collectionType, setCollectionType] = useState<CollectionCategoryId>('couple');
  const [customLabel, setCustomLabel] = useState('');
  const [coverMode, setCoverMode] = useState<'default' | 'upload'>('default');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const coverPreviewRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; title: string } | null>(null);
  const [pickingFor, setPickingFor] = useState<'import' | 'memory' | null>(null);
  const [pickQuery, setPickQuery] = useState('');

  const openHub = useCallback(() => {
    setError(null);
    setMode('hub');
  }, []);

  const clearCover = useCallback(() => {
    if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current);
    coverPreviewRef.current = null;
    setCoverPreview(null);
    setCoverFile(null);
  }, []);

  const openNewCollection = useCallback(() => {
    setError(null);
    setName('');
    setCollectionType('couple');
    setCustomLabel('');
    setCoverMode('default');
    clearCover();
    setMode('collection');
  }, [clearCover]);

  const close = useCallback(() => {
    setMode(null);
    setPickingFor(null);
    setPickQuery('');
    setBusy(false);
    setError(null);
    setCoverMode('default');
    clearCover();
  }, [clearCover]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, close]);

  const collectionOptions = collections && collections.length > 0
    ? collections
    : relationships.map((r) => ({
        id: r.id,
        title: r.partnerName || 'Our Story',
        memberCount: 0,
        memoryCount: 0,
        storyCount: 0,
        wrappedCount: 0,
        coverImageUrl: null as string | null,
        category: null as string | null,
      }));

  const goImport = (id: string) => {
    close();
    router.push(`/create-story?collectionId=${encodeURIComponent(id)}`);
  };

  const goAddMemory = (id: string) => {
    close();
    router.push(`/collection/${id}/memories?addMemory=1`);
  };

  const handleCreateCollection = async () => {
    if (!name.trim()) return;
    if (collectionType === 'custom' && !customLabel.trim()) {
      setError('Name your custom category');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await apiClient.createRelationship({
        name: name.trim(),
        category: collectionType,
        categoryLabel: collectionType === 'custom' ? customLabel.trim() : undefined,
      });
      if (coverMode === 'upload' && coverFile) {
        try {
          await apiClient.uploadCollectionCover(result.id, coverFile);
        } catch {
          setError('The collection is ready. The cover could not be uploaded, so the category cover is used.');
        }
      }
      invalidateCache('collections');
      invalidateCache('home');
      await refetch();
      setCreated({ id: result.id, title: result.partnerName || name.trim() });
      setMode('created');
    } catch (err: any) {
      setError(err?.message || 'Could not create collection');
    } finally {
      setBusy(false);
    }
  };

  const paper = (label: string, icon: ReactNode, onClick: () => void, disabled = false) => (
    <button
      type="button"
      className="ifolder-action"
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        if (!disabled) onClick();
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  const hubPapers = activeCollectionId
    ? [
        paper('Add Memory', <MemoryIcon />, () => goAddMemory(activeCollectionId)),
        paper('Import Chat', <ImportIcon />, () => goImport(activeCollectionId)),
        paper('Create Story', <StoryIcon />, () => { close(); router.push(`/collection/${activeCollectionId}/story`); }),
        paper('Request contribution', <MemoryIcon />, () => { close(); router.push(`/collection/${activeCollectionId}/requests/new`); }),
        paper('Create poll', <StoryIcon />, () => { close(); router.push(`/collection/${activeCollectionId}/polls/new`); }),
      ]
    : [
        paper('New Collection', <FolderIcon />, openNewCollection),
        paper('Import Chat', <ImportIcon />, () => {
          if (collectionOptions.length === 1) goImport(collectionOptions[0].id);
          else if (collectionOptions.length > 1) setPickingFor('import');
          else openNewCollection();
        }),
        paper('Add Memory', <MemoryIcon />, () => {
          if (collectionOptions.length === 1) goAddMemory(collectionOptions[0].id);
          else if (collectionOptions.length > 1) setPickingFor('memory');
        }, collectionOptions.length === 0),
      ];

  const value = useMemo(() => ({ openHub, openNewCollection }), [openHub, openNewCollection]);
  const showFolder = mode === 'hub' && !pickingFor;

  return (
    <CreateFlowContext.Provider value={value}>
      {children}
      {showFolder && (
        <div className="create-folder-overlay" onClick={close} role="presentation">
          <div
            className="create-folder-stage"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-folder-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="create-folder-title">{activeCollectionId ? 'Create in this collection' : 'Create'}</h2>
            <InteractiveFolder
              size={1.15}
              color="#3B1F38"
              label="CREATE"
              openOnMount
              items={hubPapers}
            />
            <p className="create-folder-hint">Hover a card, then choose one.</p>
            <button type="button" className="create-folder-close" onClick={close}>Close</button>
          </div>
        </div>
      )}
      {mode && !showFolder && (
        <div className="create-hub-overlay" onClick={close} role="presentation">
          <div
            className="create-hub-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-hub-title"
            onClick={(e) => e.stopPropagation()}
          >
            {mode === 'hub' && pickingFor && (
              <>
                <div className="create-pick-handle" aria-hidden="true" />
                <div className="create-hub-header">
                  <div>
                    <p className="create-pick-kicker">{pickingFor === 'import' ? 'Import chat' : 'Add memory'}</p>
                    <h2 id="create-hub-title">Select collection</h2>
                  </div>
                  <button type="button" className="modal-close" onClick={close} aria-label="Close">×</button>
                </div>
                <p className="create-pick-lead">
                  {pickingFor === 'import'
                    ? 'Choose the collection this chat belongs to.'
                    : 'Choose the collection for this memory.'}
                </p>
                <label className="create-pick-search">
                  <span className="visually-hidden">Search collections</span>
                  <input
                    value={pickQuery}
                    onChange={(event) => setPickQuery(event.target.value)}
                    placeholder="Search collections"
                  />
                </label>
                <div className="create-pick-scroll">
                <ul className="create-hub-list create-pick-list">
                  {collectionOptions
                    .filter((collection) => collection.title.toLowerCase().includes(pickQuery.trim().toLowerCase()))
                    .map((collection) => {
                      const memories = collection.memoryCount || 0;
                      const stories = collection.storyCount || 0;
                      return (
                        <li key={collection.id}>
                          <button
                            type="button"
                            className="create-pick-card"
                            onClick={() => (pickingFor === 'import' ? goImport(collection.id) : goAddMemory(collection.id))}
                          >
                            <img
                              src={collectionBannerSrc(collection.coverImageUrl, collection.category, collection.id, 160)}
                              alt=""
                            />
                            <span className="create-pick-copy">
                              <strong>{collection.title}</strong>
                              <span>
                                {memories} {memories === 1 ? 'memory' : 'memories'}
                                {' · '}
                                {stories} {stories === 1 ? 'story' : 'stories'}
                              </span>
                            </span>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                              <polyline points="9 18 15 12 9 6" />
                            </svg>
                          </button>
                        </li>
                      );
                    })}
                </ul>
                </div>
                {collectionOptions.filter((collection) => collection.title.toLowerCase().includes(pickQuery.trim().toLowerCase())).length === 0 && (
                  <p className="create-pick-empty">No collection matches that search.</p>
                )}
                <button
                  type="button"
                  className="create-pick-back"
                  onClick={() => {
                    setPickQuery('');
                    setPickingFor(null);
                  }}
                >
                  Back
                </button>
              </>
            )}

            {mode === 'collection' && (
              <>
                <div className="create-hub-header">
                  <h2 id="create-hub-title">New Collection</h2>
                  <button type="button" className="modal-close" onClick={close} aria-label="Close">×</button>
                </div>
                <form
                  className="create-hub-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCreateCollection();
                  }}
                >
                  <label>
                    Name
                    <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Our Story" />
                  </label>
                  <fieldset className="clib-choice-set">
                    <legend>Category</legend>
                    <div className="clib-choice">
                      {COLLECTION_CATEGORIES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={collectionType === item.id ? 'clib-choice-on' : ''}
                          onClick={() => setCollectionType(item.id)}
                          aria-pressed={collectionType === item.id}
                        >
                          <CategoryMark id={item.id} />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  {collectionType === 'custom' && (
                    <label>
                      Custom category
                      <input
                        value={customLabel}
                        onChange={(e) => setCustomLabel(e.target.value)}
                        required
                        maxLength={24}
                        placeholder="Reunion, team, project…"
                      />
                    </label>
                  )}
                  <fieldset className="create-cover-choice">
                    <legend>Cover</legend>
                    <div className="create-cover-options" role="radiogroup" aria-label="Cover">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={coverMode === 'default'}
                        className={coverMode === 'default' ? 'create-cover-option create-cover-option-on' : 'create-cover-option'}
                        onClick={() => {
                          setCoverMode('default');
                          clearCover();
                        }}
                      >
                        Use default
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={coverMode === 'upload'}
                        className={coverMode === 'upload' ? 'create-cover-option create-cover-option-on' : 'create-cover-option'}
                        onClick={() => setCoverMode('upload')}
                      >
                        Upload cover
                      </button>
                    </div>
                    {coverMode === 'upload' && (
                      <div className="create-cover-upload">
                        {coverPreview ? (
                          <img src={coverPreview} alt="Uploaded cover" className="create-cover-thumb" />
                        ) : (
                          <span className="create-cover-slot" aria-hidden="true">Cover</span>
                        )}
                        <label className="create-cover-file">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = '';
                              if (!file) return;
                              if (!file.type.startsWith('image/')) {
                                setError('Choose an image for the cover.');
                                return;
                              }
                              if (file.size > 10 * 1024 * 1024) {
                                setError('Cover photos must be 10MB or smaller.');
                                return;
                              }
                              setError(null);
                              if (coverPreviewRef.current) URL.revokeObjectURL(coverPreviewRef.current);
                              const url = URL.createObjectURL(file);
                              coverPreviewRef.current = url;
                              setCoverFile(file);
                              setCoverPreview(url);
                            }}
                          />
                          {coverPreview ? 'Change photo' : 'Choose photo'}
                        </label>
                      </div>
                    )}
                  </fieldset>
                  {error && <p role="alert">{error}</p>}
                  <button type="submit" className="btn btn-primary" disabled={busy || !name.trim() || (collectionType === 'custom' && !customLabel.trim())}>
                    {busy ? 'Creating…' : 'Create Collection'}
                  </button>
                </form>
              </>
            )}

            {mode === 'created' && created && (
              <>
                <div className="create-hub-header">
                  <h2 id="create-hub-title">{created.title} is ready</h2>
                  <button type="button" className="modal-close" onClick={close} aria-label="Close">×</button>
                </div>
                <p className="create-hub-hint">Start with a chat import, a memory, or an invite.</p>
                {error && <p role="alert">{error}</p>}
                <div className="create-hub-actions">
                  <button type="button" className="create-hub-action" onClick={() => goImport(created.id)}>Import Chat</button>
                  <button type="button" className="create-hub-action" onClick={() => goAddMemory(created.id)}>Add Memory</button>
                  <button type="button" className="create-hub-action" onClick={() => { close(); router.push(`/collection/${created.id}/invite`); }}>Invite Someone</button>
                  <button type="button" className="btn btn-secondary" onClick={() => { close(); router.push(`/collection/${created.id}`); }}>Open Collection</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </CreateFlowContext.Provider>
  );
}

function FolderIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function StoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}
