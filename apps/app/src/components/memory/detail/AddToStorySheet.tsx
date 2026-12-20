'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Memory } from '@memoryos/api-client';
import { apiClient } from '@memoryos/api-client';
import { useCollectionStories, useGenerateStory, invalidateCache } from '@/hooks/useData';
import { MemorySheet } from './MemorySheet';

export function AddToStorySheet({
  memory,
  onClose,
}: {
  memory: Memory;
  onClose: () => void;
}) {
  const router = useRouter();
  const collectionId = memory.relationshipId || '';
  const { data: stories, loading, error, refetch } = useCollectionStories(collectionId);
  const { generate, loading: creating, error: createError } = useGenerateStory();
  const [title, setTitle] = useState('');
  const [storyId, setStoryId] = useState<string | null>(null);
  const [chapters, setChapters] = useState<Array<{ id: string; title: string; included: boolean }>>([]);
  const [chapterStatus, setChapterStatus] = useState<'idle' | 'loading' | 'error' | 'empty'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function openStory(id: string) {
    setStoryId(id);
    setNotice(null);
    setChapterStatus('loading');
    try {
      const result = await apiClient.getStoryChapters(id);
      const rows = result.data.map((chapter) => ({
        id: chapter.id,
        title: chapter.title,
        included: (chapter.memoryIds || []).includes(memory.id),
      }));
      setChapters(rows);
      setChapterStatus(rows.length === 0 ? 'empty' : 'idle');
    } catch {
      setChapterStatus('error');
    }
  }

  async function addToChapter(chapterId: string) {
    if (!storyId || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const excerpt = (memory.description || '').trim().slice(0, 280);
      await apiClient.createStoryContribution(storyId, chapterId, {
        type: 'NOTE',
        content: excerpt ? `${memory.title}\n\n${excerpt}` : memory.title,
        visibility: memory.visibility === 'PRIVATE' ? 'PRIVATE' : 'SHARED',
        sourceMemoryId: memory.id,
      });
      invalidateCache(`story-contributions:${storyId}`);
      setNotice('Added to this story.');
    } catch {
      setNotice('Could not add this memory. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function createStory() {
    if (!collectionId || creating) return;
    const result = await generate(collectionId, memory.sourceImportId ?? null, title.trim() || undefined);
    if (!result) return;
    onClose();
    router.push(`/stories/${result.id}`);
  }

  const selected = (stories || []).find((story) => story.id === storyId);

  return (
    <MemorySheet title="Add this memory to" onClose={onClose}>
      {!collectionId && (
        <p className="mdx-sheet-note">This memory is not in a collection, so it cannot join a story yet.</p>
      )}
      {collectionId && loading && <p className="mdx-sheet-note" aria-busy="true">Looking for stories…</p>}
      {error && (
        <p className="mdx-sheet-note">
          Stories could not be loaded.{' '}
          <button type="button" className="mdx-link-btn" onClick={() => refetch()}>Retry</button>
        </p>
      )}
      {collectionId && !loading && !error && !storyId && (
        <div className="mdx-sheet-list">
          {(stories || []).length === 0 && <p className="mdx-sheet-note">No stories in this collection yet.</p>}
          {(stories || []).map((story) => (
            <button key={story.id} type="button" className="mdx-sheet-item" onClick={() => { void openStory(story.id); }}>
              {story.title || 'Untitled story'}
            </button>
          ))}
        </div>
      )}
      {selected && (
        <div className="mdx-sheet-list">
          <button type="button" className="mdx-link-btn" onClick={() => { setStoryId(null); setNotice(null); }}>
            All stories
          </button>
          <p className="mdx-sheet-note">{selected.title}</p>
          {chapterStatus === 'loading' && <p className="mdx-sheet-note" aria-busy="true">Opening chapters…</p>}
          {chapterStatus === 'error' && (
            <p className="mdx-sheet-note">
              Chapters could not be loaded.{' '}
              <button type="button" className="mdx-link-btn" onClick={() => { void openStory(selected.id); }}>Retry</button>
            </p>
          )}
          {chapterStatus === 'empty' && <p className="mdx-sheet-note">This story has no chapters yet.</p>}
          {chapters.map((chapter) => (
            <button
              key={chapter.id}
              type="button"
              className="mdx-sheet-item"
              disabled={busy || chapter.included}
              onClick={() => { void addToChapter(chapter.id); }}
            >
              {chapter.title || 'Chapter'}
              <small>{chapter.included ? 'Already in this chapter' : 'Add a note from this memory'}</small>
            </button>
          ))}
          {selected && (
            <button type="button" className="mdx-link-btn" onClick={() => { onClose(); router.push(`/stories/${selected.id}`); }}>
              Open story
            </button>
          )}
        </div>
      )}
      {notice && <p className="mdx-sheet-note" role="status">{notice}</p>}
      {collectionId && (
        <form
          className="mdx-create-row"
          onSubmit={(event) => {
            event.preventDefault();
            void createStory();
          }}
        >
          <label className="add-memory-field">
            <span className="add-memory-label">Create new story</span>
            <input
              className="add-memory-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Anniversary Story"
              aria-label="New story title"
              maxLength={120}
            />
          </label>
          {createError && <p className="mdx-sheet-note">Could not create a story. Try again.</p>}
          <button type="submit" className="btn btn-secondary" disabled={creating}>
            {creating ? 'Creating…' : 'Create new story'}
          </button>
          <p className="mdx-sheet-note">A new story is built from this collection, using the story you already have.</p>
        </form>
      )}
    </MemorySheet>
  );
}
