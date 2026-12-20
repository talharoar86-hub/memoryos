'use client';

import { useEffect, useState } from 'react';
import { apiClient, mentionQueryAtCursor, retainedMentionIds } from '@memoryos/api-client';
import { useCollectionMembers } from '@/hooks/useData';

const REACTIONS = [
  { id: 'heart', label: 'Love', glyph: '♥' },
  { id: 'laugh', label: 'Laugh', glyph: '☺' },
  { id: 'wow', label: 'Surprised', glyph: '!' },
  { id: 'celebrate', label: 'Celebrate', glyph: '↑' },
] as const;

type ParentType = 'MEMORY' | 'STORY' | 'CHAPTER' | 'POLL';

type CommentRow = {
  id: string;
  body: string;
  state: string;
  parentCommentId: string | null;
  createdAt: string;
  isYou: boolean;
  author: { displayName: string };
};

export function MemoryDiscussion({
  memoryId,
  collectionId,
  parentType = 'MEMORY',
  parentId,
}: {
  memoryId: string;
  collectionId?: string | null;
  parentType?: ParentType;
  parentId?: string;
}) {
  const targetId = parentId || memoryId;
  const membersResult = useCollectionMembers(collectionId || '');
  const members = (membersResult.data?.data || []).filter((member) => member.status === 'ACTIVE');
  const [count, setCount] = useState(0);
  const [mine, setMine] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [caret, setCaret] = useState(0);
  const [selectedMentions, setSelectedMentions] = useState<Array<{ userId: string; displayName: string }>>([]);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [error, setError] = useState<string | null>(null);
  const mentionQuery = mentionQueryAtCursor(draft, caret);
  const mentionChoices = mentionQuery === null
    ? []
    : members.filter((member) => member.displayName.toLowerCase().includes(mentionQuery.toLowerCase())).slice(0, 6);

  async function load(nextCursor?: string | null) {
    const result = await apiClient.listComments(parentType, targetId, nextCursor);
    setComments((current) => nextCursor ? [...current, ...result.data] : result.data);
    setCursor(result.nextCursor);
  }

  useEffect(() => {
    let cancelled = false;
    apiClient.getReactions(parentType, targetId).then((summary) => {
      if (cancelled) return;
      setCount(summary.count);
      setMine(summary.mine);
    }).catch(() => undefined);
    apiClient.listComments(parentType, targetId).then((result) => {
      if (cancelled) return;
      setComments(result.data);
      setCursor(result.nextCursor);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [parentType, targetId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash.startsWith('#comment-')) return;
    setOpen(true);
    const nodeId = hash.slice(1);
    window.setTimeout(() => document.getElementById(nodeId)?.scrollIntoView({ block: 'center' }), 50);
  }, [comments.length]);

  async function openThread() {
    setOpen(true);
    try {
      await load();
      setError(null);
    } catch (e: unknown) {
      const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(message || 'You cannot comment in this collection');
    }
  }

  async function react(next: string) {
    const value = mine === next ? null : next;
    const saved = await apiClient.setReaction(parentType, targetId, value) as { count: number; mine: string | null };
    setCount(saved.count);
    setMine(saved.mine);
  }

  async function send() {
    const text = draft.trim();
    if (!text || status === 'sending') return;
    const clientKey = `${parentType}:${targetId}:${replyTo || 'root'}:${text}`;
    const mentionIds = retainedMentionIds(text, selectedMentions);
    setStatus('sending');
    setError(null);
    try {
      await apiClient.createComment(parentType, targetId, { body: text, parentCommentId: replyTo, clientKey, mentionIds });
      setDraft('');
      setSelectedMentions([]);
      setReplyTo(null);
      setStatus('idle');
      await load();
    } catch (e: unknown) {
      const message = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setStatus('failed');
      setError(message || 'Couldn’t save this yet. Your draft is still here.');
    }
  }

  const roots = comments.filter((comment) => !comment.parentCommentId);
  const repliesOf = (id: string) => comments.filter((comment) => comment.parentCommentId === id);

  return (
    <section className="mdx-block" aria-label="Discussion">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {REACTIONS.map((reaction) => (
          <button
            key={reaction.id}
            type="button"
            className="btn btn-secondary"
            aria-label={reaction.label}
            aria-pressed={mine === reaction.id}
            onClick={() => void react(reaction.id)}
            style={{ minWidth: 44, minHeight: 44 }}
          >
            {reaction.glyph}
          </button>
        ))}
        {count > 0 && <span aria-label={`${count} reactions`}>{count}</span>}
        <button type="button" className="btn btn-secondary" onClick={() => void openThread()} style={{ minHeight: 44 }}>
          Comments ({comments.length})
        </button>
      </div>
      {open && (
        <div style={{ marginTop: 12 }}>
          {roots.length === 0 && <p>Start the conversation.</p>}
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {roots.map((comment) => (
              <li key={comment.id} id={`comment-${comment.id}`} style={{ marginBottom: 12 }}>
                <strong>{comment.author.displayName}</strong>
                <p>{comment.state === 'DELETED' ? 'Comment deleted' : comment.body}</p>
                <button type="button" onClick={() => setReplyTo(comment.id)} style={{ minHeight: 44 }}>Reply</button>
                <ul style={{ listStyle: 'none', paddingLeft: 16 }}>
                  {repliesOf(comment.id).map((reply) => (
                    <li key={reply.id} id={`comment-${reply.id}`}>
                      <strong>{reply.author.displayName}</strong>
                      <p>{reply.state === 'DELETED' ? 'Comment deleted' : reply.body}</p>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {cursor && (
            <button type="button" className="btn btn-secondary" onClick={() => void load(cursor)}>Load more comments</button>
          )}
          <label htmlFor={`comment-${parentType}-${targetId}`}>Write a comment</label>
          <textarea
            id={`comment-${parentType}-${targetId}`}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setCaret(event.target.selectionStart || 0);
              setStatus('idle');
            }}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart || 0)}
            rows={3}
            style={{ width: '100%' }}
          />
          {mentionChoices.length > 0 && (
            <ul aria-label="Mention a member" style={{ listStyle: 'none', padding: 0 }}>
              {mentionChoices.map((member) => (
                <li key={member.userId}>
                  <button
                    type="button"
                    style={{ minHeight: 44 }}
                    onClick={() => {
                      const query = mentionQuery || '';
                      const token = `@${query}`;
                      const at = draft.lastIndexOf(token);
                      const next = at >= 0
                        ? `${draft.slice(0, at)}@${member.displayName} ${draft.slice(at + token.length)}`
                        : `${draft}@${member.displayName} `;
                      setDraft(next);
                      setCaret(next.length);
                      setSelectedMentions((current) => current.some((item) => item.userId === member.userId)
                        ? current
                        : [...current, { userId: member.userId, displayName: member.displayName }]);
                    }}
                  >
                    {member.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {status === 'sending' && <p>Saving…</p>}
          {error && <p role="alert">{error} <button type="button" onClick={() => void send()}>Retry</button></p>}
          <button type="button" className="btn btn-primary" onClick={() => void send()} disabled={status === 'sending' || !draft.trim()} style={{ minHeight: 44 }}>
            {replyTo ? 'Send reply' : 'Write a comment'}
          </button>
        </div>
      )}
    </section>
  );
}
