'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { apiClient, type StorySourceMemory } from '@memoryos/api-client';
import { useStoryContributions, invalidateCache } from '@/hooks/useData';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';

type AddType = 'PERSPECTIVE' | 'NOTE' | 'PHOTO' | 'VOICE' | 'MEMORY' | 'TEXT' | 'MEDIA';
type SheetPhase = 'closed' | 'open' | 'closing';

function typeLabel(type: AddType): string {
  switch (type) {
    case 'TEXT':
    case 'PERSPECTIVE':
      return 'Perspective';
    case 'NOTE':
      return 'Note';
    case 'MEDIA':
    case 'PHOTO':
      return 'Photo';
    case 'VOICE':
      return 'Voice';
    case 'MEMORY':
      return 'Memory';
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}

/**
 * Story Contributions for a single chapter.
 *
 * This is STORY collaboration ("what I want added/emphasized in this chapter"),
 * intentionally SEPARATE from Memory perspectives ("my side of this moment").
 * It never writes to memory_perspectives and is clearly labelled + attributed.
 */
export function StoryContributions({
  storyId,
  chapterId,
  sources,
  canModerate = false,
}: {
  storyId: string;
  chapterId: string;
  sources: StorySourceMemory[];
  canModerate?: boolean;
}) {
  const { data: all, refetch } = useStoryContributions(storyId, canModerate);
  const contributions = React.useMemo(
    () => (all || []).filter((c) => c.chapterId === chapterId),
    [all, chapterId],
  );

  const [sheet, setSheet] = React.useState<SheetPhase>('closed');
  const [type, setType] = React.useState<AddType>('PERSPECTIVE');
  const [content, setContent] = React.useState('');
  const [visibility, setVisibility] = React.useState<'SHARED' | 'PRIVATE'>('SHARED');
  const [sourceMemoryId, setSourceMemoryId] = React.useState('');
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editContent, setEditContent] = React.useState('');
  const [editVisibility, setEditVisibility] = React.useState<'SHARED' | 'PRIVATE'>('SHARED');

  const refresh = () => {
    invalidateCache(canModerate ? `story-contributions:${storyId}:hidden` : `story-contributions:${storyId}`);
    refetch();
  };

  const moderate = async (id: string, action: 'approve' | 'hide' | 'remove') => {
    setBusy(true);
    setError(null);
    try {
      await apiClient.moderateStoryContribution(id, action);
      refresh();
    } catch (e: any) {
      setError(e?.message || 'Could not update this contribution.');
    } finally {
      setBusy(false);
    }
  };

  const busyRef = React.useRef(false);
  busyRef.current = busy;

  const requestClose = () => {
    if (busy || sheet !== 'open') return;
    setSheet('closing');
  };

  React.useEffect(() => {
    if (sheet === 'closed') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busyRef.current) setSheet((current) => (current === 'open' ? 'closing' : current));
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheet]);

  React.useEffect(() => {
    if (sheet !== 'closing') return undefined;
    const timer = window.setTimeout(() => {
      setType('PERSPECTIVE');
      setContent('');
      setVisibility('SHARED');
      setSourceMemoryId('');
      setFile(null);
      setError(null);
      setSheet('closed');
    }, 240);
    return () => window.clearTimeout(timer);
  }, [sheet]);

  const save = async () => {
    setError(null);
    if (type === 'MEDIA' || type === 'PHOTO' || type === 'VOICE') {
      if (!file) { setError(type === 'VOICE' ? 'Choose a voice note.' : 'Choose a photo or video to add.'); return; }
      setBusy(true);
      try {
        // Only claim success AFTER server persistence completes.
        await apiClient.uploadStoryContributionMedia(storyId, chapterId, file, {
          visibility,
          sourceMemoryId: sourceMemoryId || null,
          content: content.trim() || undefined,
        });
        setSheet('closing');
        refresh();
      } catch (e: any) {
        setError(e?.message || 'Could not add media. Please try again.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (type === 'MEMORY' && !sourceMemoryId) { setError('Choose a memory to add.'); return; }
    if (type !== 'MEMORY' && !content.trim()) { setError('Write something to add to this chapter.'); return; }
    setBusy(true);
    try {
      await apiClient.createStoryContribution(storyId, chapterId, {
        type,
        content: content.trim(),
        visibility,
        sourceMemoryId: sourceMemoryId || null,
      });
      setSheet('closing');
      refresh();
    } catch (e: any) {
      setError(e?.message || 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (id: string, current: string | null, vis: 'SHARED' | 'PRIVATE') => {
    setEditingId(id);
    setEditContent(current || '');
    setEditVisibility(vis);
  };

  const saveEdit = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiClient.updateStoryContribution(id, { content: editContent.trim(), visibility: editVisibility });
      setEditingId(null);
      refresh();
    } catch (e: any) {
      setError(e?.message || 'Could not update. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiClient.deleteStoryContribution(id);
      refresh();
    } catch (e: any) {
      setError(e?.message || 'Could not delete. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const sheetNode = sheet !== 'closed' && typeof document !== 'undefined'
    ? createPortal(
      <div
        className={`story-add-overlay${sheet === 'closing' ? ' is-closing' : ''}`}
        onClick={requestClose}
      >
        <div
          className={`story-add-sheet${sheet === 'closing' ? ' is-closing' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-add-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="story-add-handle" />
          <div className="story-add-head">
            <div>
              <p className="story-add-kicker">This chapter</p>
              <h2 id="story-add-title">Add to Story</h2>
            </div>
            <button type="button" className="story-add-close" onClick={requestClose} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="story-add-body">
            <div className="story-add-types" role="tablist" aria-label="What to add">
              {(['PERSPECTIVE', 'NOTE', 'PHOTO', 'VOICE', 'MEMORY'] as AddType[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={type === option}
                  className={type === option ? 'is-active' : ''}
                  onClick={() => setType(option)}
                >
                  {typeLabel(option)}
                </button>
              ))}
            </div>

            {(type === 'MEDIA' || type === 'PHOTO' || type === 'VOICE') ? (
              <label className="story-add-file">
                <input
                  type="file"
                  accept={type === 'VOICE' ? 'audio/*' : type === 'PHOTO' ? 'image/*,video/*' : 'image/*,video/*,audio/*'}
                  onChange={(event) => setFile(event.target.files?.[0] || null)}
                />
                <span>{file ? file.name : 'Choose a photo, video, or voice note'}</span>
              </label>
            ) : null}

            <textarea
              className="story-add-field"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={type === 'MEDIA' ? 3 : 5}
              placeholder={type === 'NOTE' ? 'A note you want kept with this chapter…' : type === 'PHOTO' || type === 'VOICE' || type === 'MEDIA' ? 'Optional caption…' : type === 'PERSPECTIVE' ? 'Your perspective. Only what you remember.' : 'A line you want added to this chapter…'}
            />

            {sources.length > 0 && (
              <label className="story-add-source">
                Relate to a memory
                <select value={sourceMemoryId} onChange={(event) => setSourceMemoryId(event.target.value)}>
                  <option value="">None</option>
                  {sources.map((memory) => (
                    <option key={memory.id} value={memory.id}>{memory.title}</option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              className={`story-add-private${visibility === 'PRIVATE' ? ' is-on' : ''}`}
              aria-pressed={visibility === 'PRIVATE'}
              onClick={() => setVisibility((current) => (current === 'PRIVATE' ? 'SHARED' : 'PRIVATE'))}
            >
              <span>Only you can see this</span>
              <span className="story-add-switch" aria-hidden="true" />
            </button>
            {error && <p className="story-contribution-error" role="alert">{error}</p>}
          </div>
          <div className="story-add-footer">
            <button type="button" className="story-add-submit" disabled={busy} onClick={save}>
              {busy ? 'Saving…' : 'Add to Story'}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )
    : null;

  return (
    <div className="story-contributions">
      {contributions.length === 0 ? (
        <button type="button" className="story-contributions-launch" onClick={() => setSheet('open')}>
          <span>
            <span className="story-contributions-label">Add to Story</span>
            <span className="story-contributions-empty">A note, a line, or a photo for this chapter.</span>
          </span>
          <span className="story-contributions-plus" aria-hidden="true">+</span>
        </button>
      ) : (
        <div className="story-contributions-head">
          <div className="story-contributions-label">Add to Story</div>
          <button type="button" className="story-contributions-add-btn" onClick={() => setSheet('open')}>
            Add
          </button>
        </div>
      )}

      {contributions.map((c) => (
        <div key={c.id} className="story-contribution">
          <div className="story-contribution-head">
            <span className="story-contribution-author">
              {c.displayName}
              {c.isYou && <span className="story-contribution-you">You</span>}
            </span>
            <span className={`story-contribution-type story-contribution-type-${c.type.toLowerCase()}`}>{typeLabel(c.type)}</span>
            {c.visibility === 'PRIVATE' && <span className="story-contribution-private">Private</span>}
            {c.status === 'HIDDEN' && <span className="story-contribution-private">Hidden</span>}
            {c.status === 'PENDING' && <span className="story-contribution-private">Pending</span>}
          </div>

          {editingId === c.id ? (
            <div className="story-contribution-edit">
              <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={3} />
              <div className="story-contribution-edit-actions">
                <label className="story-contribution-visibility">
                  <input type="checkbox" checked={editVisibility === 'PRIVATE'} onChange={(e) => setEditVisibility(e.target.checked ? 'PRIVATE' : 'SHARED')} />
                  Private
                </label>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => saveEdit(c.id)}>Save</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <>
              {c.content && <p className="story-contribution-body">{c.content}</p>}
              {c.media && (
                <div className="story-contribution-media">
                  <AuthorizedMedia
                    url={c.media.url}
                    mimeType={c.media.mimeType}
                    category={c.media.category}
                    alt="Story contribution media"
                    className="story-contribution-media-img"
                  />
                  <span className="story-contribution-media-provenance">Added to Story</span>
                </div>
              )}
              {(c.isYou || canModerate) && (
                <div className="story-contribution-actions">
                  {c.isYou && c.type !== 'MEDIA' && c.type !== 'PHOTO' && c.type !== 'VOICE' && (
                    <button type="button" className="story-contribution-action" onClick={() => startEdit(c.id, c.content, c.visibility)}>Edit</button>
                  )}
                  {canModerate && c.status !== 'ACTIVE' && (
                    <button type="button" className="story-contribution-action" onClick={() => moderate(c.id, 'approve')}>Approve</button>
                  )}
                  {canModerate && c.status === 'ACTIVE' && (
                    <button type="button" className="story-contribution-action" onClick={() => moderate(c.id, 'hide')}>Hide</button>
                  )}
                  {c.isYou && (
                    <button type="button" className="story-contribution-action story-contribution-action-danger" onClick={() => remove(c.id)}>Delete</button>
                  )}
                  {canModerate && !c.isYou && (
                    <button type="button" className="story-contribution-action story-contribution-action-danger" onClick={() => moderate(c.id, 'remove')}>Remove</button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ))}

      {error && sheet === 'closed' && <p className="story-contribution-error" role="alert">{error}</p>}
      {sheetNode}
    </div>
  );
}
