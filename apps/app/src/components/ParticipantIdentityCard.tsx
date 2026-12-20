'use client';

import { useState } from 'react';
import { ChatParticipant } from '@memoryos/api-client';

interface ParticipantIdentityCardProps {
  participant: ChatParticipant;
  mode: 'couple' | 'group';
  isCurrentUserSelected?: boolean;
  isSelected?: boolean;
  focusMode?: 'everyone' | 'selected';
  onMarkCurrentUser: () => void;
  onToggleSelected: () => void;
  onRename: (displayName: string) => Promise<void>;
  renaming: boolean;
  saving: boolean;
}

export function ParticipantIdentityCard({
  participant,
  mode,
  isCurrentUserSelected,
  isSelected,
  focusMode,
  onMarkCurrentUser,
  onToggleSelected,
  onRename,
  renaming,
  saving,
}: ParticipantIdentityCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(participant.displayName);

  const startEdit = () => {
    setDraft(participant.displayName);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setDraft(participant.displayName);
    setIsEditing(false);
  };

  const saveEdit = async () => {
    const trimmed = draft.trim();
    if (trimmed.length === 0 || trimmed === participant.displayName) {
      setIsEditing(false);
      return;
    }
    await onRename(trimmed);
    setIsEditing(false);
  };

  const displayName = isEditing ? draft : participant.displayName;
  const messageCount = participant.messageCount ?? 0;
  const hasOriginalName = participant.originalName && participant.originalName !== participant.displayName;

  return (
    <div className="participant-card">
      <div className="participant-card-body">
        <div className="participant-card-main">
          <div className="participant-avatar" aria-hidden="true">
            {initials(displayName)}
          </div>
          <div className="participant-card-info">
            {isEditing ? (
              <input
                className="participant-name-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Enter a name"
                maxLength={255}
                autoFocus
                aria-label="New display name"
              />
            ) : (
              <span className="participant-display-name" title={displayName}>
                {displayName}
              </span>
            )}
            {hasOriginalName && !isEditing && (
              <span className="participant-original-name">
                {participant.originalName}
                {' '}· {messageCount} message{messageCount === 1 ? '' : 's'}
              </span>
            )}
            {hasOriginalName && isEditing && (
              <span className="participant-original-name-muted">
                Was: {participant.originalName}
              </span>
            )}
            {!hasOriginalName && !isEditing && (
              <span className="participant-original-name">
                {messageCount} message{messageCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>

        <div className="participant-card-controls">
          {mode === 'couple' && (
            <button
              type="button"
              className={`participant-radio ${isCurrentUserSelected ? 'participant-radio-selected' : ''}`}
              onClick={onMarkCurrentUser}
              disabled={saving}
              aria-pressed={isCurrentUserSelected}
              aria-label={isCurrentUserSelected ? `${displayName} is you` : `Mark ${displayName} as me`}
            >
              <span
                className="participant-radio-dot"
                style={{ background: isCurrentUserSelected ? '#E89AAE' : undefined }}
                aria-hidden="true"
              />
              <span className="participant-radio-label">This is me</span>
            </button>
          )}

          {mode === 'group' && (
            <button
              type="button"
              className={`participant-checkbox ${isSelected ? 'participant-checkbox-checked' : ''}`}
              onClick={() => focusMode === 'selected' && onToggleSelected()}
              disabled={saving || focusMode !== 'selected'}
              aria-pressed={isSelected}
              aria-label={isSelected ? `Exclude ${displayName}` : `Include ${displayName}`}
            >
              <span
                className="participant-checkbox-mark"
                style={{ opacity: isSelected ? 1 : 0, color: '#3B1F38' }}
                aria-hidden="true"
              >
                ✓
              </span>
              <span className="participant-checkbox-label">Include in story</span>
            </button>
          )}
        </div>
      </div>

      <div className="participant-card-actions">
        {isEditing ? (
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={cancelEdit}
              disabled={renaming}
              aria-label="Cancel rename"
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={saveEdit}
              disabled={renaming || saving}
              aria-label="Save name"
            >
              {renaming ? 'Saving...' : 'Save'}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={startEdit}
            disabled={saving}
            aria-label={`Rename ${displayName}`}
          >
            Rename
          </button>
        )}
      </div>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
