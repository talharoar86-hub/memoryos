'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { apiClient } from '@memoryos/api-client';
import { useCollectionMembers } from '@/hooks/useData';

const PROMPTS = [
  'What do you remember about this day?',
  'Could you add your photos from this moment?',
  'Tell your side of this memory.',
  'Add any detail we might have missed.',
];

export default function NewRequestPage() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();
  const id = params.id as string;
  const { data } = useCollectionMembers(id);
  const [recipientId, setRecipientId] = useState(search.get('recipientId') || '');
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const members = (data?.data || []).filter((member) => member.role !== 'OWNER' || true);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const created = await apiClient.createContributionRequest(id, {
        recipientId,
        memoryId: search.get('memoryId'),
        prompt,
        message,
      }) as { id: string };
      router.push(`/collection/${id}/requests/${created.id}`);
    } catch (e: unknown) {
      const text = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(text || 'Couldn’t save this yet. Your draft is still here.');
      setBusy(false);
    }
  }

  return (
    <section className="collab-section">
      <Link href={`/collection/${id}`}>Back</Link>
      <h1>Request contribution</h1>
      <p>This asks a member who already has access. It does not invite someone new.</p>
      <p>No reminder is sent. The request stays open until it is completed, declined, or cancelled.</p>
      <label>Recipient
        <select value={recipientId} onChange={(event) => setRecipientId(event.target.value)} aria-label="Recipient">
          <option value="">Choose a member</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>{member.displayName}</option>
          ))}
        </select>
      </label>
      <label>Prompt
        <select value={prompt} onChange={(event) => setPrompt(event.target.value)} aria-label="Prompt">
          {PROMPTS.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label>Note
        <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} aria-label="Request note" />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="btn btn-primary" disabled={busy || !recipientId} onClick={() => void send()}>Send request</button>
    </section>
  );
}
