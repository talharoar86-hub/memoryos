'use client';

import { useState } from 'react';
import { MemorySheet } from './MemorySheet';
import {
  visibilityLabel,
  type ShareConfig,
  type ShareSelection,
  type ShareVisibility,
} from './sessionState';

const VISIBILITY: ShareVisibility[] = ['only_me', 'collection', 'link'];

const FIELDS: Array<{ key: keyof ShareSelection; label: string; hint?: string }> = [
  { key: 'hero', label: 'Hero photo' },
  { key: 'story', label: 'Memory story' },
  { key: 'people', label: 'People' },
  { key: 'facts', label: 'Facts' },
  { key: 'messages', label: 'Messages', hint: 'Private until you turn this on' },
  { key: 'location', label: 'Location', hint: 'Private until you turn this on' },
  { key: 'evidence', label: 'Evidence', hint: 'Private until you turn this on' },
  { key: 'comments', label: 'Comments', hint: 'Left out unless you turn this on' },
  { key: 'privateNotes', label: 'Private notes', hint: 'Left out unless you turn this on' },
];

export function ShareSettingsSheet({
  initial,
  onClose,
  onContinue,
}: {
  initial: ShareConfig;
  onClose: () => void;
  onContinue: (config: ShareConfig) => void;
}) {
  const [visibility, setVisibility] = useState<ShareVisibility>(initial.visibility);
  const [selection, setSelection] = useState<ShareSelection>(initial.selection);

  return (
    <MemorySheet title="Share memory" label="Only the content shown in this preview will be included." onClose={onClose}>
      <fieldset className="mdx-choice-set">
        <legend>Visibility</legend>
        {VISIBILITY.map((value) => (
          <label key={value} className="mdx-choice">
            <input
              type="radio"
              name="share-visibility"
              checked={visibility === value}
              onChange={() => setVisibility(value)}
            />
            <span>{visibilityLabel(value)}</span>
          </label>
        ))}
      </fieldset>
      {visibility === 'link' && (
        <p className="mdx-sheet-note" role="note">
          A link share expires after 30 days. Anyone with the link can see only the fields you turn on.
        </p>
      )}
      <fieldset className="mdx-choice-set">
        <legend>This memory contains</legend>
        {FIELDS.map((field) => (
          <label key={field.key} className="mdx-choice">
            <input
              type="checkbox"
              checked={selection[field.key]}
              onChange={() => setSelection((current) => ({ ...current, [field.key]: !current[field.key] }))}
            />
            <span>
              {field.label}
              {field.hint && <small>{field.hint}</small>}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="mdx-sheet-note">Messages, location, and evidence stay off unless you include them.</p>
      <div className="mdx-sheet-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onContinue({ visibility, selection })}
        >
          Continue
        </button>
      </div>
    </MemorySheet>
  );
}
