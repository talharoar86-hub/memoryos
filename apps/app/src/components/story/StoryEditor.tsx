'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  apiClient,
  type Chapter,
  type StoryAssistAction,
  type StoryEditorDocument,
  type StoryEditorMedia,
  type Memory,
  type StoryMemoryPicker,
  type StorySourceMemory,
} from '@memoryos/api-client';
import { AuthorizedMedia } from '@/components/AuthorizedMedia';
import { MemoryComposer } from '@/components/memory/MemoryComposer';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { StoryContributions } from '@/components/StoryContributions';
import { SuggestChange } from '@/components/story/SuggestChange';
import { MemoryDiscussion } from '@/components/memory/detail/MemoryDiscussion';
import { invalidateCache } from '@/hooks/useData';
import { relocateStoryInListCaches } from '@/lib/storyListCache';

type AssistChoice = Exclude<StoryAssistAction, 'custom'>;
type Sheet = 'cover' | 'memories' | 'versions' | 'leave' | 'delete' | 'archive' | 'assist' | 'settings' | 'chapter' | 'add-media' | 'media' | null;

function actionLabel(action: AssistChoice): string {
  switch (action) {
    case 'rewrite':
      return 'Rewrite';
    case 'warmer':
      return 'Make warmer';
    case 'concise':
      return 'Make concise';
    case 'expand':
      return 'Expand';
    case 'playful':
      return 'Make playful';
    case 'romantic':
      return 'Make romantic';
    case 'regenerate':
      return 'Regenerate';
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

function actionHint(action: AssistChoice): string {
  switch (action) {
    case 'rewrite':
      return 'Same facts, clearer writing';
    case 'warmer':
      return 'Same facts, gentler tone';
    case 'concise':
      return 'Shorter';
    case 'expand':
      return 'More of the detail already there';
    case 'playful':
      return 'Lighter tone';
    case 'romantic':
      return 'For a couple, without new facts';
    case 'regenerate':
      return 'A new draft from these memories';
    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

const ASSISTS: AssistChoice[] = ['rewrite', 'warmer', 'concise', 'expand', 'playful', 'romantic', 'regenerate'];

function messageOf(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') return err.message;
  return 'Something went wrong. Your story was not changed.';
}

export function StoryEditor({ collectionId, storyId }: { collectionId: string; storyId: string }) {
  const router = useRouter();
  const home = `/collection/${collectionId}/story`;
  const [doc, setDoc] = useState<StoryEditorDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [chapterTitle, setChapterTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [narrative, setNarrative] = useState('');
  const [instruction, setInstruction] = useState('');
  const [proposal, setProposal] = useState<{ summary: string | null; narrative: string } | null>(null);
  const [endingParagraph, setEndingParagraph] = useState('');
  const [endingQuote, setEndingQuote] = useState('');
  const [picker, setPicker] = useState<StoryMemoryPicker | null>(null);
  const [pickerQuery, setPickerQuery] = useState({ q: '', tag: '', place: '', person: '', year: '' });
  const [dragId, setDragId] = useState<string | null>(null);
  const [hydratedChapterId, setHydratedChapterId] = useState<string | null>(null);
  const [menuChapterId, setMenuChapterId] = useState<string | null>(null);
  const [mediaFocusId, setMediaFocusId] = useState<string | null>(null);

  const applyDoc = useCallback((next: StoryEditorDocument, keepChapterId?: string | null) => {
    setDoc(next);
    setTitle(next.story.title || '');
    setSubtitle(next.story.subtitle || '');
    const ending = next.story.ending || {};
    setEndingParagraph(ending.paragraph || '');
    setEndingQuote(ending.quote || '');
    setSelectedId((current) => {
      const preferred = keepChapterId || current;
      if (preferred && next.chapters.some((chapter) => chapter.id === preferred)) return preferred;
      return next.chapters[0]?.id || null;
    });
    if (next.mode === 'draft') setTouched(true);
    invalidateCache(`stories:collection:${collectionId}`);
    invalidateCache(`story:${next.story.id}`);
  }, [collectionId]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await apiClient.getStoryEditor(storyId);
      applyDoc(next);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  }, [applyDoc, storyId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!touched) return;
    const onLeave = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [touched]);

  useEffect(() => {
    if (!sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSheet(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [sheet]);

  const chapter = doc?.chapters.find((item) => item.id === selectedId) || null;

  useEffect(() => {
    if (!chapter) return;
    setChapterTitle(chapter.title);
    setSummary(chapter.summary || '');
    setNarrative(chapter.narrative || '');
    setProposal(null);
    setHydratedChapterId(chapter.id);
  }, [chapter?.id]);

  const ensure = useCallback(async () => {
    if (!doc) throw new Error('Still loading');
    return doc;
  }, [doc]);

  const run = useCallback(async (label: string, work: () => Promise<StoryEditorDocument | void>) => {
    setBusy(label);
    setError(null);
    try {
      const next = await work();
      if (next) applyDoc(next, selectedId);
      setTouched(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  }, [applyDoc, selectedId]);

  useEffect(() => {
    if (!doc) return;
    if (title === (doc.story.title || '') && subtitle === (doc.story.subtitle || '')) return;
    const timer = window.setTimeout(() => {
      void run('story', async () => {
        return apiClient.updateStoryDraft(doc.story.id, { title, subtitle });
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [title, subtitle, doc, run]);

  useEffect(() => {
    if (!doc || !chapter || hydratedChapterId !== chapter.id) return;
    if (chapterTitle === chapter.title && summary === (chapter.summary || '') && narrative === (chapter.narrative || '')) return;
    const chapterOrder = chapter.orderIndex;
    const chapterKey = chapter.id;
    const timer = window.setTimeout(() => {
      void run('chapter', async () => {
        const base = doc;
        const match = base.chapters.find((item) => item.id === chapterKey) || base.chapters.find((item) => item.orderIndex === chapterOrder);
        if (!match) return base;
        return apiClient.updateStoryChapter(base.story.id, match.id, {
          title: chapterTitle,
          summary,
          narrative,
        });
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [chapterTitle, summary, narrative, chapter, doc, run, hydratedChapterId]);

  const chapterMedia = useMemo(() => {
    if (!chapter || !doc) return [];
    const byId = new Map(doc.media.map((item) => [item.id, item]));
    return chapter.mediaIds?.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    }) || [];
  }, [chapter, doc]);

  const chapterSources = useMemo(() => {
    if (!chapter || !doc) return [];
    const byId = new Map(doc.sources.map((item) => [item.id, item]));
    return (chapter.memoryIds || []).flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }, [chapter, doc]);

  const moveChapter = async (index: number, direction: -1 | 1) => {
    if (!doc) return;
    const next = [...doc.chapters];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    const base = doc.mode === 'draft' ? doc : await ensure();
    const idByOld = new Map(doc.chapters.map((item, itemIndex) => {
      const match = base.chapters.find((candidate) => candidate.id === item.id)
        || base.chapters.find((candidate) => candidate.orderIndex === item.orderIndex)
        || base.chapters[itemIndex];
      return [item.id, match?.id || item.id];
    }));
    await run('reorder', () => apiClient.reorderStoryChapters(base.story.id, next.map((chapterItem) => idByOld.get(chapterItem.id) || chapterItem.id)));
  };

  const openPicker = async (storyKey: string) => {
    setSheet('memories');
    const result = await apiClient.searchStoryMemories(storyKey, pickerQuery);
    setPicker(result);
  };

  const refreshPicker = async (storyKey: string, nextQuery = pickerQuery) => {
    const result = await apiClient.searchStoryMemories(storyKey, nextQuery);
    setPicker(result);
  };

  if (loading && !doc) return <div className="story-editor"><LoadingState variant="cards" count={3} /></div>;
  if (!doc && error) return <div className="story-editor"><ErrorState message={error} onRetry={() => { setLoading(true); void load(); }} /></div>;
  if (!doc) return null;

  const readOnly = !doc.permissions.canEdit;
  const saving = busy === 'story' || busy === 'chapter';
  const statusLabel = saving ? 'Saving…' : doc.mode === 'draft' ? 'Draft' : 'Saved';
  const menuChapter = doc.chapters.find((item) => item.id === menuChapterId) || null;
  const menuChapterIndex = menuChapter ? doc.chapters.findIndex((item) => item.id === menuChapter.id) : -1;
  const focusedMedia = chapterMedia.find((item) => item.id === mediaFocusId) || null;
  const addableMedia = chapter
    ? doc.media.filter((item) => chapter.memoryIds?.includes(item.memoryId) && !chapter.mediaIds?.includes(item.id))
    : [];
  const back = () => {
    if (touched && doc.mode === 'draft') setSheet('leave');
    else router.push(home);
  };

  return (
    <div className="story-editor">
      <header className="story-editor-bar">
        <button type="button" className="story-editor-back" onClick={back}>Back</button>
        <p className="story-editor-kicker">{statusLabel}</p>
        <div className="story-editor-bar-actions">
          <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => {
            const id = doc.story.id;
            router.push(`/collection/${collectionId}/story/${id}?preview=1`);
          }}>Preview</button>
          {doc.mode === 'draft' ? (
            <button type="button" className="btn btn-primary" disabled={!!busy || readOnly} onClick={() => void run('publish', async () => {
              const saved = await apiClient.publishStoryDraft(doc.story.id);
              setTouched(false);
              router.push(`/collection/${collectionId}/story/${saved.story.id}`);
              return saved;
            })}>Save version</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => router.push(home)}>Done</button>
          )}
        </div>
      </header>

      {error && <p className="story-editor-alert" role="alert">{error}</p>}
      {readOnly && <p className="story-editor-note">You can read this story. Editing is limited to people allowed to contribute.</p>}

      <section className="story-editor-card">
        <label>
          Title
          <input value={title} disabled={readOnly} onChange={(event) => { setTitle(event.target.value); setTouched(true); }} />
        </label>
        <label>
          Subtitle
          <textarea value={subtitle} disabled={readOnly} rows={2} onChange={(event) => { setSubtitle(event.target.value); setTouched(true); }} placeholder="How this story opens." />
        </label>
        <div className="story-editor-cover-row">
          <div className="story-editor-cover">
            {doc.story.coverImageUrl ? (
              <AuthorizedMedia url={doc.story.coverImageUrl} alt="" className="story-editor-cover-media" interactive={false} pending="skeleton" />
            ) : <span>No cover</span>}
          </div>
          <div>
            <p className="story-editor-label">Cover</p>
            <button type="button" className="btn btn-secondary" disabled={readOnly} onClick={() => setSheet('cover')}>Change cover</button>
          </div>
        </div>
        <div className="story-editor-share">
          <p className="story-editor-label">Story privacy</p>
          <p>{doc.sharing.label}. This uses the collection’s sharing.</p>
          <Link href={doc.sharing.settingsPath}>Collection settings</Link>
          <Link href={doc.sharing.invitePath}>Invite link</Link>
        </div>
      </section>

      <section className="story-editor-card">
        <div className="story-editor-section-head">
          <h2>Chapters</h2>
          <button type="button" className="btn btn-secondary" disabled={readOnly || !!busy} onClick={() => void run('add', async () => {
            const base = await ensure();
            return apiClient.addStoryChapter(base.story.id);
          })}>Add chapter</button>
        </div>
        <ol className="story-editor-chapters">
          {doc.chapters.map((item, index) => (
            <li
              key={item.id}
              draggable={!readOnly}
              onDragStart={() => setDragId(item.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (!dragId || dragId === item.id) return;
                const ids = doc.chapters.map((chapterItem) => chapterItem.id);
                const from = ids.indexOf(dragId);
                const to = ids.indexOf(item.id);
                if (from < 0 || to < 0) return;
                ids.splice(to, 0, ids.splice(from, 1)[0]);
                void run('reorder', async () => {
                  const base = await ensure();
                  return apiClient.reorderStoryChapters(base.story.id, ids);
                });
              }}
              className={item.id === selectedId ? 'is-selected' : ''}
            >
              <button type="button" className="story-editor-chapter-main" onClick={() => setSelectedId(item.id)}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {item.title}
              </button>
              <div className="story-editor-chapter-actions">
                <button type="button" aria-label="Move up" disabled={readOnly || index === 0} onClick={() => void moveChapter(index, -1)}>↑</button>
                <button type="button" aria-label="Move down" disabled={readOnly || index === doc.chapters.length - 1} onClick={() => void moveChapter(index, 1)}>↓</button>
                <button type="button" aria-label={`Chapter actions for ${item.title}`} disabled={readOnly} onClick={() => { setMenuChapterId(item.id); setSheet('chapter'); }}>More</button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {chapter && (
        <section className="story-editor-card story-editor-chapter">
          <p className="story-editor-kicker">Chapter {String((chapter.orderIndex || 0) + 1).padStart(2, '0')}</p>
          <div className="story-editor-writing">
          <label>
            Chapter title
            <input value={chapterTitle} disabled={readOnly} onChange={(event) => { setChapterTitle(event.target.value); setTouched(true); }} />
          </label>
          <label>
            Opening line
            <textarea value={summary} disabled={readOnly} rows={2} onChange={(event) => { setSummary(event.target.value); setTouched(true); }} />
          </label>
          <fieldset className="story-editor-choice story-editor-segment" disabled={readOnly}>
            <legend>Chapter hero</legend>
            {(['photo', 'video', 'none'] as const).map((kind) => (
              <button key={kind} type="button" className={chapter.heroKind === kind ? 'is-on' : ''} onClick={() => void run('hero', async () => {
                const base = await ensure();
                const match = base.chapters.find((item) => item.id === chapter.id) || base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                if (!match) return base;
                return apiClient.updateStoryChapter(base.story.id, match.id, { heroKind: kind, heroMediaId: kind === 'none' ? null : chapter.heroMediaId });
              })}>{kind === 'none' ? 'None' : kind === 'photo' ? 'Photo' : 'Video'}</button>
            ))}
          </fieldset>
          <label>
            Narrative
            <textarea value={narrative} disabled={readOnly} rows={10} onChange={(event) => { setNarrative(event.target.value); setTouched(true); }} />
          </label>
          <div className="story-editor-ai">
            <p className="story-editor-label">Writing</p>
            <p>Your text stays as it is until you accept a draft. Nothing is invented.</p>
            <button type="button" className="btn btn-secondary" disabled={readOnly} onClick={() => setSheet('assist')}>
              {proposal ? 'Review writing draft' : 'Improve writing'}
            </button>
          </div>
          </div>

          <div className="story-editor-block story-editor-sources">
            <div className="story-editor-section-head">
              <h3>Memories behind this chapter</h3>
              <button type="button" className="btn btn-secondary" disabled={readOnly} onClick={() => void openPicker(doc.story.id)}>Add memory</button>
            </div>
            {chapterSources.length === 0 && <p className="story-editor-note">No memories yet.</p>}
            <ol>
              {chapterSources.map((memory, index) => (
                <li key={memory.id}>
                  <span>
                    <strong>{memory.title}</strong>
                    {[memory.date, memory.location].filter(Boolean).join(' · ') ? <em>{[memory.date, memory.location].filter(Boolean).join(' · ')}</em> : null}
                  </span>
                  <div className="story-editor-memory-actions">
                  <button type="button" disabled={readOnly || index === 0} onClick={() => void run('mem', async () => {
                    const ids = [...(chapter.memoryIds || [])];
                    const [moved] = ids.splice(index, 1);
                    ids.splice(index - 1, 0, moved);
                    const base = await ensure();
                    const match = base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                    return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { memoryIds: ids });
                  })}>Up</button>
                  <button type="button" disabled={readOnly || index === chapterSources.length - 1} onClick={() => void run('mem', async () => {
                    const ids = [...(chapter.memoryIds || [])];
                    const [moved] = ids.splice(index, 1);
                    ids.splice(index + 1, 0, moved);
                    const base = await ensure();
                    const match = base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                    return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { memoryIds: ids });
                  })}>Down</button>
                  <button type="button" disabled={readOnly} onClick={() => void run('mem', async () => {
                    const ids = (chapter.memoryIds || []).filter((id) => id !== memory.id);
                    const base = await ensure();
                    const match = base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                    return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { memoryIds: ids });
                  })}>Remove</button>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="story-editor-block story-editor-media">
            <div className="story-editor-section-head">
              <h3>Media</h3>
              <button type="button" className="btn btn-secondary" disabled={readOnly || addableMedia.length === 0} onClick={() => setSheet('add-media')}>Add</button>
            </div>
            {chapterMedia.length === 0 && <p className="story-editor-note">Media comes from the memories in this chapter.</p>}
            <div className="story-editor-media-grid">
              {chapterMedia.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`story-editor-media-tile${item.id === chapter.heroMediaId ? ' is-hero' : ''}`}
                  disabled={readOnly}
                  onClick={() => { setMediaFocusId(item.id); setSheet('media'); }}
                >
                  <AuthorizedMedia url={item.url} mimeType={item.mimeType} category={item.category} alt="" interactive={false} pending="skeleton" />
                  {item.id === chapter.heroMediaId && <span>Hero</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="story-editor-block story-editor-people">
            <h3>Perspectives</h3>
            <p className="story-editor-note">A perspective is written by the person who lived it. This story will not invent one.</p>
            <ul>
              {doc.members.map((member) => <li key={member.userId}>{member.isYou ? 'You' : member.displayName}</li>)}
            </ul>
            <StoryContributions storyId={doc.story.id} chapterId={chapter.id} sources={chapterSources} canModerate={doc.permissions.canModerate} />
            {!doc.permissions.canEdit && (
              <SuggestChange storyId={doc.story.id} chapterId={chapter.id} collectionId={collectionId} />
            )}
            <MemoryDiscussion memoryId={doc.story.id} parentType="CHAPTER" parentId={chapter.id} collectionId={collectionId} />
          </div>
        </section>
      )}

      <section className="story-editor-card">
        <h2>Ending</h2>
        <label>
          Closing paragraph
          <textarea value={endingParagraph} disabled={readOnly} rows={4} onChange={(event) => setEndingParagraph(event.target.value)} onBlur={() => void run('ending', () => apiClient.updateStoryDraft(doc.story.id, { ending: { paragraph: endingParagraph, quote: endingQuote, memoryId: doc.story.ending?.memoryId, mediaId: doc.story.ending?.mediaId } }))} />
        </label>
        <label>
          Quote
          <input value={endingQuote} disabled={readOnly} onChange={(event) => setEndingQuote(event.target.value)} onBlur={() => void run('ending', () => apiClient.updateStoryDraft(doc.story.id, { ending: { paragraph: endingParagraph, quote: endingQuote, memoryId: doc.story.ending?.memoryId, mediaId: doc.story.ending?.mediaId } }))} />
        </label>
      </section>

      <section className="story-editor-card story-editor-menu">
        <button type="button" onClick={() => setSheet('settings')}>Story settings</button>
        <button type="button" onClick={() => router.push(`/collection/${collectionId}/polls/new?storyId=${doc.story.id}`)}>Create poll</button>
        <button type="button" onClick={() => setSheet('versions')}>Version history</button>
        {doc.permissions.canDelete && (
          <>
            <button type="button" onClick={() => setSheet('archive')}>Archive story</button>
            <button type="button" className="is-danger" onClick={() => setSheet('delete')}>Delete story</button>
          </>
        )}
      </section>

      {sheet === 'cover' && (
        <CoverSheet
          media={doc.media}
          onClose={() => setSheet(null)}
          onPick={(mediaId) => void run('cover', async () => {
            const base = await ensure();
            setSheet(null);
            return apiClient.updateStoryDraft(base.story.id, { coverMediaId: mediaId });
          })}
          onRemove={() => void run('cover', async () => {
            const base = await ensure();
            setSheet(null);
            return apiClient.updateStoryDraft(base.story.id, { removeCover: true });
          })}
          onUpload={(file) => void run('cover', async () => {
            const base = await ensure();
            setSheet(null);
            return apiClient.uploadStoryCover(base.story.id, file);
          })}
          pollHref={`/collection/${collectionId}/polls/new?storyId=${doc.story.id}`}
        />
      )}

      {sheet === 'memories' && chapter && (
        <MemorySheet
          collectionId={collectionId}
          picker={picker}
          query={pickerQuery}
          selected={new Set(chapter.memoryIds || [])}
          onClose={() => setSheet(null)}
          onQuery={(next) => {
            setPickerQuery(next);
            void refreshPicker(doc.story.id, next);
          }}
          onAdd={(memory) => {
            setSheet(null);
            void run('add-memory', async () => {
              const ids = Array.from(new Set([...(chapter.memoryIds || []), memory.id]));
              const base = await ensure();
              const match = base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
              return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { memoryIds: ids });
            });
          }}
        />
      )}

      {sheet === 'assist' && chapter && (
        <EditorModal title="Improve writing" onClose={() => setSheet(null)}>
          <p className="story-editor-note">Same facts only. Your current text stays until you use a draft.</p>
          <div className="story-editor-assist-list">
            {ASSISTS.map((action) => (
              <button key={action} type="button" disabled={readOnly || !!busy} onClick={() => void (async () => {
                setBusy(action);
                setError(null);
                try {
                  const base = await ensure();
                  const match = base.chapters.find((item) => item.id === chapter.id) || base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                  if (!match) return;
                  const result = await apiClient.assistStoryChapter(base.story.id, match.id, { action });
                  setProposal(result.proposal);
                  if (base.story.id !== doc.story.id) applyDoc(base, match.id);
                } catch (err) {
                  setError(messageOf(err));
                } finally {
                  setBusy(null);
                }
              })()}>
                <strong>{busy === action ? 'Writing…' : actionLabel(action)}</strong>
                <span>{actionHint(action)}</span>
              </button>
            ))}
          </div>
          <label>
            Custom instruction
            <textarea value={instruction} disabled={readOnly} rows={3} placeholder="Make this more personal and natural, but do not add any new fact." onChange={(event) => setInstruction(event.target.value)} />
          </label>
          <button type="button" className="btn btn-secondary" disabled={readOnly || !!busy || !instruction.trim()} onClick={() => void (async () => {
            setBusy('custom');
            try {
              const base = await ensure();
              const match = base.chapters.find((item) => item.id === chapter.id) || base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
              if (!match) return;
              const result = await apiClient.assistStoryChapter(base.story.id, match.id, { action: 'custom', instruction });
              setProposal(result.proposal);
            } catch (err) {
              setError(messageOf(err));
            } finally {
              setBusy(null);
            }
          })()}>{busy === 'custom' ? 'Writing…' : 'Draft from instruction'}</button>
          {proposal && (
            <div className="story-editor-proposal">
              <p className="story-editor-label">Draft — not applied</p>
              {proposal.summary && <p>{proposal.summary}</p>}
              <p>{proposal.narrative}</p>
              <div className="story-editor-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setProposal(null)}>Keep current text</button>
                <button type="button" className="btn btn-primary" onClick={() => void run('apply', async () => {
                  const base = await ensure();
                  const match = base.chapters.find((item) => item.id === chapter.id) || base.chapters.find((item) => item.orderIndex === chapter.orderIndex);
                  if (!match) return base;
                  setNarrative(proposal.narrative);
                  setSummary(proposal.summary || summary);
                  setProposal(null);
                  setSheet(null);
                  return apiClient.updateStoryChapter(base.story.id, match.id, {
                    narrative: proposal.narrative,
                    summary: proposal.summary,
                  });
                })}>Use this draft</button>
              </div>
            </div>
          )}
        </EditorModal>
      )}

      {sheet === 'settings' && (
        <EditorModal title="Story settings" onClose={() => setSheet(null)}>
          <Choice
            label="Style"
            value={doc.story.style || 'personal'}
            options={[['personal', 'Personal'], ['warm', 'Warm'], ['romantic', 'Romantic'], ['funny', 'Funny'], ['minimal', 'Minimal']]}
            disabled={readOnly}
            onChange={(style) => void run('style', async () => {
              const base = await ensure();
              return apiClient.updateStoryDraft(base.story.id, { style: style as StoryEditorDocument['story']['style'] });
            })}
          />
          <Choice
            label="Length"
            value={doc.story.length || 'medium'}
            options={[['short', 'Short'], ['medium', 'Medium'], ['detailed', 'Detailed']]}
            disabled={readOnly}
            onChange={(length) => void run('length', async () => {
              const base = await ensure();
              return apiClient.updateStoryDraft(base.story.id, { length: length as StoryEditorDocument['story']['length'] });
            })}
          />
          <Choice
            label="Voice"
            value={doc.story.narrativePerspective || 'neutral'}
            options={[['neutral', 'Neutral'], ['first_person', 'First person'], ['our_story', 'Our story']]}
            disabled={readOnly}
            onChange={(voice) => void run('voice', async () => {
              const base = await ensure();
              return apiClient.updateStoryDraft(base.story.id, { narrativePerspective: voice as StoryEditorDocument['story']['narrativePerspective'] });
            })}
          />
          <div className="story-editor-meta">
            <p>{doc.stats.chapters} chapters</p>
            <p>{doc.stats.memories} memories</p>
            <p>{doc.stats.media} media</p>
            <p>Created {new Date(doc.stats.createdAt).toLocaleDateString()}</p>
            <p>Updated {new Date(doc.stats.updatedAt).toLocaleDateString()}</p>
          </div>
        </EditorModal>
      )}

      {sheet === 'chapter' && menuChapter && menuChapterIndex >= 0 && (
        <EditorModal title={menuChapter.title || 'Chapter'} onClose={() => setSheet(null)}>
          <div className="story-editor-modal-stack">
            <button type="button" className="btn btn-secondary" disabled={menuChapterIndex === 0 || !!busy} onClick={() => void moveChapter(menuChapterIndex, -1)}>Move up</button>
            <button type="button" className="btn btn-secondary" disabled={menuChapterIndex === doc.chapters.length - 1 || !!busy} onClick={() => void moveChapter(menuChapterIndex, 1)}>Move down</button>
            <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => void run('copy', async () => {
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.id === menuChapter.id) || base.chapters[menuChapterIndex];
              setSheet(null);
              return apiClient.duplicateStoryChapter(base.story.id, match.id);
            })}>Duplicate</button>
            <button type="button" className="btn btn-secondary story-editor-danger-btn" disabled={!!busy} onClick={() => void run('delete-chapter', async () => {
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.id === menuChapter.id) || base.chapters[menuChapterIndex];
              setSheet(null);
              return apiClient.deleteStoryChapter(base.story.id, match.id);
            })}>Delete chapter</button>
          </div>
          <p className="story-editor-note">Deleting a chapter does not delete its memories.</p>
        </EditorModal>
      )}

      {sheet === 'add-media' && chapter && (
        <EditorModal title="Add media" onClose={() => setSheet(null)}>
          <p className="story-editor-note">From the memories already in this chapter.</p>
          <AddMedia
            disabled={readOnly}
            available={addableMedia}
            onAdd={(item) => void run('media', async () => {
              const ids = [...(chapter.mediaIds || []), item.id];
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.orderIndex === chapter.orderIndex);
              setSheet(null);
              return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { mediaIds: ids });
            })}
          />
        </EditorModal>
      )}

      {sheet === 'media' && chapter && focusedMedia && (
        <EditorModal title="Media" onClose={() => setSheet(null)}>
          <div className="story-editor-media-preview">
            <AuthorizedMedia url={focusedMedia.url} mimeType={focusedMedia.mimeType} category={focusedMedia.category} alt="" interactive={false} pending="skeleton" />
          </div>
          <div className="story-editor-modal-stack">
            <button type="button" className="btn btn-secondary" disabled={!!busy} onClick={() => void run('hero-media', async () => {
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.orderIndex === chapter.orderIndex);
              const kind = `${focusedMedia.category || ''} ${focusedMedia.mimeType || ''}`.toLowerCase().includes('video') ? 'video' : 'photo';
              setSheet(null);
              return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { heroMediaId: focusedMedia.id, heroKind: kind });
            })}>Set as hero</button>
            <button type="button" className="btn btn-secondary" disabled={!!busy || chapterMedia[0]?.id === focusedMedia.id} onClick={() => void run('media', async () => {
              const ids = [...(chapter.mediaIds || [])];
              const index = ids.indexOf(focusedMedia.id);
              if (index <= 0) return;
              const [moved] = ids.splice(index, 1);
              ids.splice(index - 1, 0, moved);
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.orderIndex === chapter.orderIndex);
              return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { mediaIds: ids });
            })}>Move earlier</button>
            <button type="button" className="btn btn-secondary story-editor-danger-btn" disabled={!!busy} onClick={() => void run('media', async () => {
              const ids = (chapter.mediaIds || []).filter((id) => id !== focusedMedia.id);
              const base = await ensure();
              const match = base.chapters.find((candidate) => candidate.orderIndex === chapter.orderIndex);
              setSheet(null);
              return apiClient.updateStoryChapter(base.story.id, match?.id || chapter.id, { mediaIds: ids });
            })}>Remove from chapter</button>
          </div>
        </EditorModal>
      )}

      {sheet === 'versions' && (
        <EditorModal title="Version history" onClose={() => setSheet(null)}>
          <ul className="story-editor-version-list">
            {doc.versions.map((version) => (
              <li key={version.id}>
                <span>V{version.version} — {version.publication === 'CURRENT' ? 'Current' : version.publication === 'DRAFT' ? 'Draft' : new Date(version.createdAt).toLocaleDateString()}</span>
                <button type="button" onClick={() => router.push(`/collection/${collectionId}/story/${version.id}`)}>Read</button>
                <button type="button" disabled={readOnly || version.publication === 'DRAFT'} onClick={() => void run('restore', async () => {
                  const restored = await apiClient.restoreStoryVersion(doc.story.id, version.id);
                  setSheet(null);
                  return restored;
                })}>Restore</button>
              </li>
            ))}
          </ul>
        </EditorModal>
      )}

      {sheet === 'leave' && (
        <EditorModal title={doc.mode === 'draft' ? 'You have unsaved changes.' : 'Your edits are saved on this story.'} onClose={() => setSheet(null)}>
          <div className="story-editor-modal-stack">
            <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>Keep editing</button>
            {doc.mode === 'draft' ? (
              <>
                <button type="button" className="btn btn-secondary" onClick={() => void (async () => {
                  await apiClient.discardStoryDraft(doc.story.id);
                  setTouched(false);
                  router.push(home);
                })()}>Discard</button>
                <button type="button" className="btn btn-primary" onClick={() => void run('publish', async () => {
                  const saved = await apiClient.publishStoryDraft(doc.story.id);
                  setTouched(false);
                  router.push(`/collection/${collectionId}/story/${saved.story.id}`);
                  return saved;
                })}>Save version</button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => { setTouched(false); router.push(home); }}>Back to story</button>
            )}
          </div>
        </EditorModal>
      )}

      {sheet === 'archive' && (
        <EditorModal title="Archive this story?" onClose={() => setSheet(null)}>
          <p className="story-editor-note">It leaves the Story tab and appears in Archive. Your memories stay in this collection.</p>
          <div className="story-editor-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => void run('archive', async () => {
              await apiClient.archiveStory(doc.story.id);
              relocateStoryInListCaches(collectionId, { ...doc.story, publication: 'ARCHIVED', archivedAt: new Date().toISOString() }, true);
              setTouched(false);
              setSheet(null);
              router.push(`${home}?tab=archive`);
            })}>Archive story</button>
          </div>
        </EditorModal>
      )}

      {sheet === 'delete' && (
        <EditorModal title="Delete this story?" onClose={() => setSheet(null)}>
          <p className="story-editor-note">Deleting this story will not delete your memories.</p>
          <div className="story-editor-modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setSheet(null)}>Cancel</button>
            <button type="button" className="btn btn-primary story-editor-danger-btn" onClick={() => void (async () => {
              await apiClient.deleteStory(doc.story.id);
              setTouched(false);
              router.push(home);
            })()}>Delete story</button>
          </div>
        </EditorModal>
      )}
    </div>
  );
}

function EditorModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="story-editor-overlay" role="presentation" onClick={onClose}>
      <div className="story-editor-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="story-editor-modal-head">
          <h2>{title}</h2>
          <button type="button" className="story-editor-modal-close" onClick={onClose} aria-label="Close">Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<[string, string]>;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="story-editor-choice" disabled={disabled}>
      <legend>{label}</legend>
      {options.map(([id, name]) => (
        <button key={id} type="button" className={value === id ? 'is-on' : ''} onClick={() => onChange(id)}>{name}</button>
      ))}
    </fieldset>
  );
}

function AddMedia({
  available,
  disabled,
  onAdd,
}: {
  available: StoryEditorMedia[];
  disabled: boolean;
  onAdd: (item: StoryEditorMedia) => void;
}) {
  if (!available.length) return <p className="story-editor-note">Media comes from the memories in this chapter.</p>;
  return (
    <div className="story-editor-media-grid">
      {available.map((item) => (
        <button key={item.id} type="button" className="story-editor-media-tile" disabled={disabled} onClick={() => onAdd(item)}>
          <AuthorizedMedia url={item.url} mimeType={item.mimeType} category={item.category} alt="" interactive={false} pending="skeleton" />
          <span>Add</span>
        </button>
      ))}
    </div>
  );
}

function CoverSheet({
  media,
  onClose,
  onPick,
  onRemove,
  onUpload,
  pollHref,
}: {
  media: StoryEditorMedia[];
  onClose: () => void;
  onPick: (id: string) => void;
  onRemove: () => void;
  onUpload: (file: File) => void;
  pollHref?: string;
}) {
  return (
    <EditorModal title="Cover" onClose={onClose}>
      <p className="story-editor-note">Choose from this story’s media, or upload a new photo.</p>
      <div className="story-editor-modal-actions">
        <label className="btn btn-secondary">
          Upload
          <input type="file" accept="image/*,video/*" hidden onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onUpload(file);
          }} />
        </label>
        <button type="button" className="btn btn-secondary" onClick={onRemove}>Remove</button>
        {pollHref && <a className="btn btn-secondary" href={pollHref}>Poll this cover</a>}
      </div>
      <div className="story-editor-media-grid">
        {media.map((item) => (
          <button key={item.id} type="button" className="story-editor-media-tile" onClick={() => onPick(item.id)}>
            <AuthorizedMedia url={item.url} mimeType={item.mimeType} category={item.category} alt="" interactive={false} pending="skeleton" />
          </button>
        ))}
      </div>
    </EditorModal>
  );
}

function MemorySheet({
  collectionId,
  picker,
  query,
  selected,
  onClose,
  onQuery,
  onAdd,
}: {
  collectionId: string;
  picker: StoryMemoryPicker | null;
  query: { q: string; tag: string; place: string; person: string; year: string };
  selected: Set<string>;
  onClose: () => void;
  onQuery: (query: { q: string; tag: string; place: string; person: string; year: string }) => void;
  onAdd: (memory: StorySourceMemory) => void;
}) {
  const [mode, setMode] = useState<'collection' | 'manual'>('collection');
  const memories = picker?.data || [];
  return (
    <EditorModal title="Add memory" onClose={onClose}>
      <div className="story-editor-segment story-editor-memory-mode" role="tablist" aria-label="How to add a memory">
        <button type="button" role="tab" aria-selected={mode === 'collection'} className={mode === 'collection' ? 'is-on' : ''} onClick={() => setMode('collection')}>From collection</button>
        <button type="button" role="tab" aria-selected={mode === 'manual'} className={mode === 'manual' ? 'is-on' : ''} onClick={() => setMode('manual')}>Add manually</button>
      </div>
      {mode === 'manual' ? (
        <MemoryComposer
          embedded
          mode="create"
          collectionId={collectionId}
          open
          onClose={() => setMode('collection')}
          onSaved={(memory: Memory) => onAdd({
            id: memory.id,
            title: memory.title,
            date: memory.date || '',
            location: memory.place || memory.location?.name || null,
            snippet: memory.description || '',
          })}
        />
      ) : (
        <>
          <input value={query.q} placeholder="Search memories" onChange={(event) => onQuery({ ...query, q: event.target.value })} />
          <div className="story-editor-filters">
            <select value={query.year} onChange={(event) => onQuery({ ...query, year: event.target.value })} aria-label="Date">
              <option value="">Any date</option>
              {picker?.facets.years.map((year) => <option key={year} value={String(year)}>{year}</option>)}
            </select>
            <select value={query.person} onChange={(event) => onQuery({ ...query, person: event.target.value })} aria-label="People">
              <option value="">Any person</option>
              {picker?.facets.people.map((person) => <option key={person} value={person}>{person}</option>)}
            </select>
            <select value={query.place} onChange={(event) => onQuery({ ...query, place: event.target.value })} aria-label="Place">
              <option value="">Any place</option>
              {picker?.facets.places.map((place) => <option key={place} value={place}>{place}</option>)}
            </select>
            <select value={query.tag} onChange={(event) => onQuery({ ...query, tag: event.target.value })} aria-label="Tags">
              <option value="">Any tag</option>
              {picker?.facets.tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
            </select>
          </div>
          {memories.length === 0 ? (
            <p className="story-editor-note">No memories match. Add one manually, or clear a filter.</p>
          ) : (
            <ul className="story-editor-memory-list">
              {memories.map((memory) => (
                <li key={memory.id}>
                  <span>
                    <strong>{memory.title}</strong>
                    {([memory.date, memory.location].filter(Boolean).join(' · ') || memory.snippet) ? <em>{[memory.date, memory.location].filter(Boolean).join(' · ') || memory.snippet}</em> : null}
                  </span>
                  <button type="button" disabled={selected.has(memory.id)} onClick={() => onAdd(memory)}>{selected.has(memory.id) ? 'Added' : 'Add'}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </EditorModal>
  );
}
