'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiClient } from '@memoryos/api-client';

interface CreatePollModalProps {
  collectionId: string;
  targetType?: string;
  targetId?: string | null;
  onClose: () => void;
  onCreated: (pollId: string) => void;
}

const CLOSE_MS = 280;
const MAX_OPTIONS = 6;

export default function CreatePollModal({
  collectionId,
  targetType,
  targetId,
  onClose,
  onCreated,
}: CreatePollModalProps) {
  const titleId = useId();
  const [closing, setClosing] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const requestClose = useCallback(() => {
    setClosing(true);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(onClose, CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [closing, onClose]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [requestClose]);

  async function publish() {
    setError(null);
    const trimmedQuestion = question.trim();
    const filled = options.map((option) => option.trim()).filter(Boolean);
    if (!trimmedQuestion) {
      setError('Add a question to publish this poll.');
      return;
    }
    if (filled.length < 2) {
      setError('Add at least two options to publish this poll.');
      return;
    }
    setSaving(true);
    try {
      const created = await apiClient.createPoll(collectionId, {
        question: trimmedQuestion,
        options: filled,
        targetType: targetType || 'COLLECTION',
        targetId: targetId || null,
      }) as { poll: { id: string } };
      onCreated(created.poll.id);
    } catch (e: unknown) {
      const text = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
      setError(text || 'Couldn’t save this yet. Your draft is still here.');
      setSaving(false);
    }
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className={`tutorial-overlay${closing ? ' tutorial-overlay-closing' : ''}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        className={`tutorial-modal poll-modal${closing ? ' tutorial-modal-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="tutorial-sheet-handle" aria-hidden="true" />

        <div className="tutorial-modal-header">
          <div className="tutorial-modal-heading">
            <p className="tutorial-modal-kicker">New poll</p>
            <h2 id={titleId} className="tutorial-modal-title">Create a poll</h2>
          </div>
          <button
            type="button"
            className="tutorial-modal-close"
            onClick={requestClose}
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="tutorial-modal-body poll-modal-body">
          <p className="poll-modal-intro">
            Ask everyone in this collection a question. Every member can vote, and the poll is automatically removed after 24 hours.
          </p>
          <label className="poll-field">
            <span className="poll-field-label">Question</span>
            <input
              className="poll-input"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              aria-label="Poll question"
              placeholder="What should we do next?"
              maxLength={280}
            />
          </label>
          <div className="poll-field">
            <span className="poll-field-label">Options</span>
            <div className="poll-options-editor">
              {options.map((option, index) => (
                <div key={index} className="poll-option-row">
                  <span className="poll-option-index" aria-hidden="true">{index + 1}</span>
                  <input
                    className="poll-input"
                    value={option}
                    aria-label={`Option ${index + 1}`}
                    placeholder={`Option ${index + 1}`}
                    maxLength={200}
                    onChange={(event) => {
                      const next = options.slice();
                      next[index] = event.target.value;
                      setOptions(next);
                    }}
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      className="poll-option-remove"
                      aria-label={`Remove option ${index + 1}`}
                      onClick={() => setOptions(options.filter((_, i) => i !== index))}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
            {options.length < MAX_OPTIONS && (
              <button type="button" className="btn btn-secondary poll-add-option" onClick={() => setOptions([...options, ''])}>
                Add option
              </button>
            )}
          </div>
          {error && <p role="alert" className="poll-error">{error}</p>}
        </div>

        <div className="tutorial-modal-footer">
          <button type="button" className="btn btn-secondary poll-cancel" onClick={requestClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary poll-publish" disabled={saving} onClick={() => void publish()}>
            {saving ? 'Publishing…' : 'Publish poll'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}