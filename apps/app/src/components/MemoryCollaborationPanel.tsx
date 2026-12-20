'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createPortal } from 'react-dom';
import { apiClient, type MemoryPerspective } from '@memoryos/api-client';
import { useMemoryPerspectives, useMemoryQuestions, invalidateCache } from '@/hooks/useData';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';

const SIDE_LIMIT = 500;
const MEDIA_LIMIT_BYTES = 10 * 1024 * 1024;

function roleName(role: string): string {
  switch (role) {
    case 'OWNER':
      return 'Owner';
    case 'EDITOR':
    case 'ADMIN':
      return 'Editor';
    case 'CONTRIBUTOR':
    case 'MEMBER':
      return 'Contributor';
    case 'VIEWER':
      return 'Viewer';
    default:
      return 'Member';
  }
}

export function MemoryCollaborationPanel({ memoryId }: { memoryId: string }) {
  const requestId = useSearchParams().get('requestId');
  const { data: perspectives, loading, refetch } = useMemoryPerspectives(memoryId);
  const { data: questions, loading: questionsLoading, refetch: refetchQuestions } = useMemoryQuestions(memoryId);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [body, setBody] = useState('');
  const [visibility, setVisibility] = useState<'SHARED' | 'PRIVATE'>('SHARED');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState<SideTab>('yours');
  const list = perspectives?.data || [];
  const yours = list.filter((item) => item.isYou);
  const theirs = list.filter((item) => !item.isYou);
  const qs = questions?.data || [];

  function clearFiles() {
    setPreviews((current) => {
      current.forEach((url) => URL.revokeObjectURL(url));
      return [];
    });
    setFiles([]);
  }

  function close() {
    if (closing || busy) return;
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      setOpen(false);
      setError(null);
      setEditingId(null);
      clearFiles();
    }, 180);
  }

  function openEditor(perspective?: MemoryPerspective) {
    setEditingId(perspective?.id ?? null);
    const savedDraft = !perspective && typeof window !== 'undefined' ? window.localStorage.getItem(`memoryos-side:${memoryId}`) : null;
    setBody((perspective?.body || savedDraft || '').slice(0, SIDE_LIMIT));
    setVisibility(perspective?.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED');
    setError(null);
    clearFiles();
    setClosing(false);
    setOpen(true);
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next: File[] = [];
    for (const file of Array.from(list)) {
      if (file.size > MEDIA_LIMIT_BYTES) {
        setError('Each file must be 10MB or smaller.');
        continue;
      }
      next.push(file);
    }
    if (next.length === 0) return;
    setError(null);
    setFiles((current) => [...current, ...next]);
    setPreviews((current) => [...current, ...next.map((file) => URL.createObjectURL(file))]);
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, item) => item !== index));
    setPreviews((current) => {
      const url = current[index];
      if (url) URL.revokeObjectURL(url);
      return current.filter((_, item) => item !== index);
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const saved = await apiClient.saveMemoryPerspective(memoryId, {
        body: body.trim(),
        visibility,
        perspectiveId: editingId,
        expectedVersion: editingId ? list.find((item) => item.id === editingId)?.version ?? null : null,
      });
      for (const file of files) {
        try {
          await apiClient.uploadMemoryMedia(memoryId, file, saved.id);
        } catch {
          window.localStorage.setItem(`memoryos-side:${memoryId}`, body);
          setError(`Couldn’t upload ${file.name}. Your draft is still here.`);
          setBusy(false);
          return;
        }
      }
      invalidateCache(`perspectives:${memoryId}`);
      window.localStorage.removeItem(`memoryos-side:${memoryId}`);
      if (requestId) {
        await apiClient.completeContributionRequest(requestId, saved.id);
      }
      await refetch();
      setToast(editingId ? 'Saved' : 'Your side was added');
      setBusy(false);
      close();
    } catch (e: unknown) {
      const details = e && typeof e === 'object' && 'details' in e ? (e as { details?: { savedBody?: string } }).details : undefined;
      const code = e && typeof e === 'object' && 'code' in e ? String((e as { code?: string }).code) : '';
      const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      window.localStorage.setItem(`memoryos-side:${memoryId}`, body);
      if (code === 'CONFLICT' && details?.savedBody) {
        setError(`Your newer edit is still on this device. Saved version: ${details.savedBody}`);
      } else {
        setError(message || 'Couldn’t save this yet. Your draft is still here.');
      }
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, closing]);

  async function answer(questionId: string) {
    const text = (answerDrafts[questionId] || '').trim();
    if (!text) return;
    setBusy(true);
    try {
      await apiClient.answerMemoryQuestion(memoryId, questionId, text);
      invalidateCache(`questions:${memoryId}`);
      await refetchQuestions();
      setToast('Answer saved');
    } catch (e: any) {
      setToast(e.message || 'Could not save answer');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
    <div className="mdx-side-questions">
    <section className="mdx-block" id="your-side">
      <div className="mdx-side-panel">
      <div className="mdx-side-tabs" role="tablist" aria-label="Memory sides">
        <button
          type="button"
          role="tab"
          id="side-tab-yours"
          className={sideTab === 'yours' ? 'mdx-side-tab mdx-side-tab-active' : 'mdx-side-tab'}
          aria-selected={sideTab === 'yours'}
          aria-controls="side-panel-yours"
          onClick={() => setSideTab('yours')}
        >
          Your side
        </button>
        <button
          type="button"
          role="tab"
          id="side-tab-theirs"
          className={sideTab === 'theirs' ? 'mdx-side-tab mdx-side-tab-active' : 'mdx-side-tab'}
          aria-selected={sideTab === 'theirs'}
          aria-controls="side-panel-theirs"
          onClick={() => setSideTab('theirs')}
        >
          Their side
        </button>
      </div>
      <SidePane
        tab={sideTab}
        loading={loading && !perspectives}
        yours={yours}
        theirs={theirs}
        onEdit={openEditor}
      />
      {sideTab === 'yours' && (
        <button type="button" className="mdx-side-add" onClick={() => openEditor()}>
          <span aria-hidden="true">+</span>
          Add your side
        </button>
      )}
      </div>
    </section>

    <section className="mdx-block" id="questions">
      <details className="mdx-questions">
      <summary className="mdx-card-head">
        <span className="mdx-card-icon" aria-hidden="true"><QuestionIcon /></span>
        <h2 className="mdx-section-title">Questions</h2>
      </summary>
      {questionsLoading && !questions ? (
        <div className="mdx-evidence-skeleton" aria-hidden="true">
          <div className="skeleton mdx-skel-line" />
          <div className="skeleton mdx-skel-line mdx-skel-short" />
        </div>
      ) : qs.length === 0 ? (
        <p className="mdx-empty-note">No questions for this memory yet.</p>
      ) : (
        qs.map((question) => (
          <article key={question.id} className="mdx-question">
            <div className="mdx-question-row">
              <p className="mdx-question-prompt">{question.prompt}</p>
              {answeringId !== question.id && (
                <button type="button" className="mdx-answer-btn" onClick={() => setAnsweringId(question.id)}>
                  Answer
                </button>
              )}
            </div>
            {question.answers.map((answerItem) => (
              <p key={answerItem.id} className="mdx-answer">
                <span>{answerItem.displayName}</span>
                {answerItem.answer}
              </p>
            ))}
            {answeringId === question.id && (
              <>
                <textarea
                  value={answerDrafts[question.id] || ''}
                  onChange={(event) => setAnswerDrafts((drafts) => ({ ...drafts, [question.id]: event.target.value }))}
                  placeholder="Your answer"
                  rows={3}
                  aria-label={question.prompt}
                />
                <button type="button" className="mdx-answer-btn" onClick={() => { void answer(question.id); }} disabled={busy || !(answerDrafts[question.id] || '').trim()}>
                  Save answer
                </button>
              </>
            )}
          </article>
        ))
      )}
      </details>
    </section>
    </div>
    {toast && <div className="toast" role="status">{toast}</div>}
      {open && typeof document !== 'undefined' && createPortal(
        <YourSideModal
          closing={closing}
          body={body}
          visibility={visibility}
          previews={files.map((file, index) => ({ url: previews[index], video: file.type.startsWith('video') }))}
          busy={busy}
          error={error}
          editing={!!editingId}
          canSave={body.trim().length > 0}
          onBody={setBody}
          onVisibility={setVisibility}
          onFiles={addFiles}
          onRemoveFile={removeFile}
          onClose={close}
          onSave={() => { void save(); }}
        />,
        document.body,
      )}
    </>
  );
}

function YourSideModal({
  closing,
  body,
  visibility,
  previews,
  busy,
  error,
  editing,
  canSave,
  onBody,
  onVisibility,
  onFiles,
  onRemoveFile,
  onClose,
  onSave,
}: {
  closing: boolean;
  body: string;
  visibility: 'SHARED' | 'PRIVATE';
  previews: Array<{ url: string; video: boolean }>;
  busy: boolean;
  error: string | null;
  editing: boolean;
  canSave: boolean;
  onBody: (value: string) => void;
  onVisibility: (value: 'SHARED' | 'PRIVATE') => void;
  onFiles: (list: FileList | null) => void;
  onRemoveFile: (index: number) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <div
      className={`add-memory-overlay side-overlay${closing ? ' add-memory-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="your-side-title"
        className={`add-memory-sheet side-sheet${closing ? ' add-memory-sheet-closing' : ''}`}
      >
        <div className="add-memory-sheet-handle" aria-hidden="true" />
        <div className="side-head">
          <span className="side-heart" aria-hidden="true">♥</span>
          <div>
            <h2 id="your-side-title">{editing ? 'Edit your side' : 'Add your side'}</h2>
            <p>Your perspective makes this memory yours.</p>
          </div>
          <button type="button" className="side-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="side-body">
          <section className="side-block">
            <h3>Your side</h3>
            <div className="side-text">
              <textarea
                value={body}
                maxLength={SIDE_LIMIT}
                onChange={(event) => onBody(event.target.value.slice(0, SIDE_LIMIT))}
                placeholder="What do you remember most about this moment?"
                rows={5}
              />
              <span className="side-count">{body.length}/{SIDE_LIMIT}</span>
            </div>
          </section>
          <section className="side-block">
            <h3>Add to your side</h3>
            <p className="side-help">Share a photo or video to make your memory even more special.</p>
            {previews.length === 0 ? (
              <label className="side-drop">
                <input type="file" accept="image/*,video/*,.heic,.heif" multiple onChange={(event) => { onFiles(event.target.files); event.target.value = ''; }} />
                <span className="side-choose">Choose file</span>
                <span>JPG, PNG, MP4 · Max 10MB</span>
              </label>
            ) : (
              <div className="side-previews">
                {previews.map((item, index) => (
                  <div key={item.url} className="side-thumb">
                    {item.video ? <span>Video</span> : <img src={item.url} alt="" />}
                    <button type="button" aria-label="Remove file" onClick={() => onRemoveFile(index)}>×</button>
                  </div>
                ))}
                <label className="side-add-more">
                  <input type="file" accept="image/*,video/*,.heic,.heif" multiple onChange={(event) => { onFiles(event.target.files); event.target.value = ''; }} />
                  +
                  <span>Add more</span>
                </label>
              </div>
            )}
          </section>
          <section className="side-block">
            <h3>Visibility</h3>
            <div className="side-visibility" role="radiogroup" aria-label="Visibility">
              <button type="button" role="radio" aria-checked={visibility === 'SHARED'} className={visibility === 'SHARED' ? 'side-option side-option-active' : 'side-option'} onClick={() => onVisibility('SHARED')}>
                <strong>Shared with members</strong>
                <span>Your side will be visible to all members of this memory.</span>
              </button>
              <button type="button" role="radio" aria-checked={visibility === 'PRIVATE'} className={visibility === 'PRIVATE' ? 'side-option side-option-active' : 'side-option'} onClick={() => onVisibility('PRIVATE')}>
                <strong>Only me</strong>
                <span>Your side will be private and visible only to you.</span>
              </button>
            </div>
          </section>
          <section className="side-block">
            <h3>Make it personal</h3>
            <p className="side-help">A little extra thought goes a long way.</p>
            <p className="side-tip">You can add a feeling, a detail, or simply what this moment means to you.</p>
          </section>
          {error && <p className="add-memory-error" role="alert">{error}</p>}
          <p className="side-later">You can edit or remove your side later.</p>
        </div>
        <div className="side-foot">
          <button type="button" className="side-cancel" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="side-save" onClick={onSave} disabled={busy || !canSave}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Save your side'}
          </button>
        </div>
      </div>
    </div>
  );
}

function sideDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function mediaKind(item: { mimeType?: string | null; category?: string | null }) {
  const kind = `${item.category || ''} ${item.mimeType || ''}`.toLowerCase();
  if (kind.includes('video')) return 'video';
  if (kind.includes('audio')) return 'audio';
  if (kind.includes('image')) return 'image';
  return 'file';
}

function PerspectiveCard({ perspective, onEdit }: { perspective: MemoryPerspective; onEdit?: () => void }) {
  const who = perspective.isYou ? 'you' : perspective.displayName;
  const when = sideDate(perspective.createdAt);
  const media = perspective.media || [];
  const sideLabel = perspective.isYou ? 'Your side' : 'Their side';
  return (
    <article className="mdx-side-card">
      <h3>{sideLabel}</h3>
      <p className="mdx-side-quote">
        <span className="mdx-side-dot" aria-hidden="true" />
        <span>{perspective.body}</span>
      </p>
      {media.length > 0 && <SideMedia media={media} title={`${sideLabel} media`} />}
      <p className="mdx-side-by">
        <span className="mdx-side-by-icon" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3.2" />
            <path d="M5 19c1.4-3 3.8-4.5 7-4.5S17.6 16 19 19" />
          </svg>
        </span>
        Added by {who}
        {perspective.role ? ` · ${roleName(perspective.role)}` : ''}
        {when ? ` · ${when}` : ''}
        {perspective.visibility === 'PRIVATE' ? ' · Only you' : ''}
      </p>
      {onEdit && (
        <button type="button" className="mdx-side-edit" onClick={onEdit}>Edit</button>
      )}
    </article>
  );
}

function SideMedia({
  media,
  title,
}: {
  media: NonNullable<MemoryPerspective['media']>;
  title: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const current = index === null ? null : media[index];

  useEffect(() => {
    if (index === null) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setIndex(null);
      if (event.key === 'ArrowLeft' && media.length > 1) {
        setIndex((value) => (value === null ? 0 : (value - 1 + media.length) % media.length));
      }
      if (event.key === 'ArrowRight' && media.length > 1) {
        setIndex((value) => (value === null ? 0 : (value + 1) % media.length));
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [index, media.length]);

  return (
    <>
      <div className="mdx-side-media">
        {media.map((item, itemIndex) => {
          const kind = mediaKind(item);
          return (
            <button
              key={item.id}
              type="button"
              className="mdx-side-thumb"
              onClick={() => setIndex(itemIndex)}
              aria-label={`View ${title} ${itemIndex + 1}`}
            >
              {kind === 'image' ? (
                <AuthorizedMedia
                  url={item.url}
                  mimeType={item.mimeType}
                  category={item.category}
                  alt=""
                  className="mdx-side-thumb-media"
                  interactive={false}
                  pending="skeleton"
                  imageLoading="lazy"
                />
              ) : (
                <span className="mdx-side-thumb-kind">{kind === 'video' ? 'Video' : kind === 'audio' ? 'Audio' : 'File'}</span>
              )}
            </button>
          );
        })}
      </div>
      {current && typeof document !== 'undefined' && createPortal(
        <div className="mdx-lightbox" role="dialog" aria-modal="true" aria-label={title}>
          <header className="mdx-lightbox-bar">
            <div className="mdx-lightbox-title">
              <p>{title}</p>
              <span>{(index ?? 0) + 1} / {media.length}</span>
            </div>
            <button type="button" className="mdx-lightbox-close" onClick={() => setIndex(null)} aria-label="Close">×</button>
          </header>
          <div className="mdx-lightbox-stage">
            {media.length > 1 && (
              <button type="button" className="mdx-lightbox-nav" onClick={() => setIndex(((index ?? 0) - 1 + media.length) % media.length)} aria-label="Previous media">‹</button>
            )}
            <AuthorizedMedia
              url={current.url}
              mimeType={current.mimeType}
              category={current.category}
              alt={title}
              className="mdx-lightbox-media"
              interactive={false}
              pending="skeleton"
              imageLoading="eager"
            />
            {media.length > 1 && (
              <button type="button" className="mdx-lightbox-nav" onClick={() => setIndex(((index ?? 0) + 1) % media.length)} aria-label="Next media">›</button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

type SideTab = 'yours' | 'theirs';

function SideEmpty({ tab }: { tab: SideTab }) {
  return (
    <div className="mdx-side-empty">
      <SideEmptyArt tab={tab} />
      <p className="mdx-empty-note">{sideEmptyCopy(tab)}</p>
    </div>
  );
}

function SideEmptyArt({ tab }: { tab: SideTab }) {
  switch (tab) {
    case 'yours':
      return (
        <svg className="mdx-side-empty-art" viewBox="0 0 120 88" fill="none" aria-hidden="true">
          <rect x="8" y="10" width="104" height="68" rx="18" fill="#F8E8EE" />
          <circle cx="40" cy="36" r="11" fill="#fff" stroke="#3B1F38" strokeWidth="2" />
          <path d="M26 60c2.2-8 6.2-12 14-12s11.8 4 14 12" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" />
          <rect x="64" y="26" width="34" height="28" rx="8" fill="#fff" stroke="#E89AAE" strokeWidth="2" />
          <path d="M71 36h20M71 44h14" stroke="#E89AAE" strokeWidth="2" strokeLinecap="round" />
          <path d="M86 18c.4 1.6 1.2 2.4 2.8 2.8-1.6.4-2.4 1.2-2.8 2.8-.4-1.6-1.2-2.4-2.8-2.8 1.6-.4 2.4-1.2 2.8-2.8z" fill="#E89AAE" />
        </svg>
      );
    case 'theirs':
      return (
        <svg className="mdx-side-empty-art" viewBox="0 0 120 88" fill="none" aria-hidden="true">
          <rect x="8" y="10" width="104" height="68" rx="18" fill="#F8E8EE" />
          <circle cx="46" cy="38" r="11" fill="#fff" stroke="#3B1F38" strokeWidth="2" />
          <path d="M32 60c2-7 6-11 14-11s12 4 14 11" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" />
          <circle cx="78" cy="38" r="11" fill="#fff" stroke="#E89AAE" strokeWidth="2" strokeDasharray="3 3" />
          <path d="M64 60c2-7 6-11 14-11s12 4 14 11" stroke="#E89AAE" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" />
        </svg>
      );
    default: {
      const unreachable: never = tab;
      return unreachable;
    }
  }
}

function sideEmptyCopy(tab: SideTab): string {
  switch (tab) {
    case 'yours':
      return 'What do you remember most about this moment?';
    case 'theirs':
      return 'No one else has shared their side of this memory yet.';
    default: {
      const unreachable: never = tab;
      return unreachable;
    }
  }
}

function SidePane({
  tab,
  loading,
  yours,
  theirs,
  onEdit,
}: {
  tab: SideTab;
  loading: boolean;
  yours: MemoryPerspective[];
  theirs: MemoryPerspective[];
  onEdit: (perspective: MemoryPerspective) => void;
}) {
  const items = tab === 'yours' ? yours : theirs;
  return (
    <div
      className="mdx-side-pane"
      role="tabpanel"
      id={tab === 'yours' ? 'side-panel-yours' : 'side-panel-theirs'}
      aria-labelledby={tab === 'yours' ? 'side-tab-yours' : 'side-tab-theirs'}
    >
      {loading ? (
        <div className="mdx-evidence-skeleton" aria-hidden="true">
          <div className="skeleton mdx-skel-line" />
          <div className="skeleton mdx-skel-line mdx-skel-short" />
        </div>
      ) : items.length === 0 ? (
        <SideEmpty tab={tab} />
      ) : (
        sideCards(tab, yours, theirs, onEdit)
      )}
    </div>
  );
}

function sideCards(
  tab: SideTab,
  yours: MemoryPerspective[],
  theirs: MemoryPerspective[],
  onEdit: (perspective: MemoryPerspective) => void,
) {
  switch (tab) {
    case 'yours':
      return yours.map((perspective) => (
        <PerspectiveCard key={perspective.id} perspective={perspective} onEdit={() => onEdit(perspective)} />
      ));
    case 'theirs':
      return theirs.map((perspective) => (
        <PerspectiveCard key={perspective.id} perspective={perspective} />
      ));
    default: {
      const unreachable: never = tab;
      return unreachable;
    }
  }
}

function QuestionIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.2 2.4c-.8.4-1.2.9-1.2 1.8" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
