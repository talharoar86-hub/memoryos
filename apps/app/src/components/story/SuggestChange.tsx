'use client';

import { useState } from 'react';
import { apiClient } from '@memoryos/api-client';

const TYPES = [
  { id: 'TITLE', label: 'Title' },
  { id: 'CAPTION', label: 'Caption' },
  { id: 'ORDER', label: 'Order' },
  { id: 'ADD_MEMORY', label: 'Add a memory' },
  { id: 'COVER', label: 'Cover' },
  { id: 'CORRECTION', label: 'Correction' },
  { id: 'REMOVE_FROM_STORY', label: 'Remove from story' },
] as const;

export function SuggestChange({ storyId, chapterId, collectionId }: { storyId: string; chapterId?: string | null; collectionId: string }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<(typeof TYPES)[number]['id']>('TITLE');
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function send() {
    const payload: Record<string, unknown> = {};
    if (type === 'TITLE') payload.title = value;
    else if (type === 'CAPTION') payload.caption = value;
    else if (type === 'ORDER') payload.orderIndex = Number(value);
    else if (type === 'ADD_MEMORY' || type === 'REMOVE_FROM_STORY') payload.memoryId = value;
    else if (type === 'COVER') payload.cover = value;
    else payload.narrative = value;
    try {
      const saved = await apiClient.createStorySuggestion(storyId, { chapterId, suggestionType: type, payload }) as { id: string };
      setStatus('Suggestion sent for review.');
      setOpen(false);
      window.location.href = `/collection/${collectionId}/suggestions/${saved.id}`;
    } catch (e: unknown) {
      const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setStatus(message || 'Couldn’t save this yet. Your draft is still here.');
    }
  }

  return (
    <section>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen((value) => !value)}>Suggest change</button>
      {status && <p role="status">{status}</p>}
      {open && (
        <div>
          <label>Change
            <select value={type} aria-label="Suggestion type" onChange={(event) => setType(event.target.value as (typeof TYPES)[number]['id'])}>
              {TYPES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label>Proposed value
            <textarea value={value} onChange={(event) => setValue(event.target.value)} rows={3} aria-label="Proposed change" />
          </label>
          <button type="button" className="btn btn-primary" onClick={() => void send()}>Send suggestion</button>
        </div>
      )}
    </section>
  );
}
