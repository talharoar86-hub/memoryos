'use client';

import { useState, useEffect, useRef } from 'react';
import { WrappedCollectionOption } from '@memoryos/api-client';

interface WrappedCollectionPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (collection: WrappedCollectionOption) => void;
  collections: WrappedCollectionOption[];
  loading: boolean;
  importConversationHref?: string;
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Unknown date';
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatNumber(n: number): string {
  return n.toLocaleString(undefined);
}

export default function WrappedCollectionPickerModal({
  isOpen,
  onClose,
  onSelect,
  collections,
  loading,
  importConversationHref,
}: WrappedCollectionPickerModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleContinue = () => {
    const selected = collections.find((c) => c.id === selectedId);
    if (selected && selected.status === 'COMPLETED') {
      onSelect(selected);
    }
  };

  const selectedCollection = collections.find((c) => c.id === selectedId);
  const canContinue = !!selectedCollection && selectedCollection.status === 'COMPLETED';

  if (!isOpen) return null;

  const usableCount = collections.filter((c) => c.status === 'COMPLETED').length;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label="Create your Wrapped"
    >
      <div className="modal-content collection-picker-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-text">
            <h2 className="modal-title">Create Your Wrapped</h2>
            <p className="modal-subtitle">
              Choose one conversation to create your Wrapped from.
            </p>
            <span className="wrapped-picker-helper">Each Wrapped is created from one conversation collection.</span>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div className="collection-picker-loading">
              <div className="loading-spinner" />
              <p className="loading-text">Loading conversations...</p>
            </div>
          ) : collections.length === 0 ? (
            <div className="collection-picker-empty">
              <p className="collection-picker-empty-title">No conversations available</p>
              <p className="collection-picker-empty-text">
                Import a WhatsApp conversation first to create a Wrapped.
              </p>
              {importConversationHref && (
                <a href={importConversationHref} className="btn btn-primary">
                  Import Chat
                </a>
              )}
            </div>
          ) : (
            <div className="collection-picker-list">
              {collections.map((collection) => {
                const isSelected = selectedId === collection.id;
                const isReady = collection.status === 'COMPLETED';
                const isProcessing = ['QUEUED', 'PARSING', 'ANALYZING', 'PROCESSING'].includes(collection.status);
                const isFailed = collection.status === 'FAILED';

                let statusLabel: string | null = null;
                let statusTone: string | null = null;
                if (isProcessing) {
                  statusLabel = 'Processing…';
                  statusTone = 'wrapped-collection-status-processing';
                } else if (isFailed) {
                  statusLabel = 'Import failed';
                  statusTone = 'wrapped-collection-status-failed';
                }
return (
                  <button
                    key={collection.id}
                    type="button"
                    className={`collection-picker-card ${isSelected ? 'collection-picker-card-selected' : ''} ${isReady ? '' : 'collection-picker-card-disabled'}`}
                    onClick={() => isReady && setSelectedId(collection.id)}
                    disabled={!isReady}
                    aria-pressed={isSelected}
                    aria-disabled={!isReady}
                  >
                    <div className="collection-picker-card-header">
                      <div className="collection-picker-card-icon">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                      </div>
                      <div className="collection-picker-card-info">
                        <span className="wrapped-picker-card-title">
                          {collection.participants.length > 0
                            ? collection.participants.join(' · ')
                            : collection.filename || 'Conversation'}
                        </span>
                        <span className="collection-picker-card-date">
                          WhatsApp conversation · Imported {formatDate(collection.importDate)}
                        </span>
                      </div>
                      {isSelected && (
                        <div className="collection-picker-card-check" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                      )}
                    </div>

                    <div className="collection-picker-card-footer">
                      <span className={`collection-picker-card-count ${isReady ? 'collection-picker-card-count-active' : 'collection-picker-card-count-disabled'}`}>
                        {isReady
                          ? `${formatNumber(collection.messageCount)} messages · ${formatNumber(collection.keptMemoryCount)} memories`
                          : statusLabel}
                      </span>
                      {statusTone && <span className={statusTone}>{statusLabel}</span>}
                      {!isReady && !isFailed && !isProcessing && <span className="collection-picker-card-hint">Not completed</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <div className="collection-picker-summary">
            <span className="collection-picker-summary-label">
              {selectedCollection ? 'Selected:' : `${usableCount} conversation${usableCount === 1 ? '' : 's'} ready`}
            </span>
            {selectedCollection && (
              <span className="collection-picker-summary-value">
                {selectedCollection.participants.join(' · ') || selectedCollection.filename}
              </span>
            )}
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={handleContinue} disabled={!canContinue}>
              Create Wrapped&nbsp;→
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}