'use client';

import type { CollectionSummary } from '@memoryos/api-client';

interface ChooseCollectionSheetProps {
  open: boolean;
  title: string;
  subtitle: string;
  collections: CollectionSummary[];
  onSelect: (collectionId: string) => void;
  onClose: () => void;
  onCreateCollection?: () => void;
}

export function ChooseCollectionSheet({
  open,
  title,
  subtitle,
  collections,
  onSelect,
  onClose,
  onCreateCollection,
}: ChooseCollectionSheetProps) {
  if (!open) return null;

  return (
    <div
      className="add-memory-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="choose-collection-title"
        className="add-memory-sheet"
      >
        <div className="add-memory-sheet-handle" aria-hidden="true" />
        <div className="add-memory-header">
          <div>
            <h2 id="choose-collection-title" className="add-memory-title">{title}</h2>
            <p className="add-memory-subtitle">{subtitle}</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="add-memory-body">
          {collections.length === 0 ? (
            <p className="add-memory-hint">Create a collection first so this memory has a home.</p>
          ) : (
            <ul className="choose-collection-list">
              {collections.map((collection) => (
                <li key={collection.id}>
                  <button
                    type="button"
                    className="choose-collection-item"
                    onClick={() => onSelect(collection.id)}
                  >
                    <span className="choose-collection-name">{collection.title}</span>
                    <span className="choose-collection-count">
                      {collection.memoryCount} {collection.memoryCount === 1 ? 'memory' : 'memories'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {collections.length === 0 && onCreateCollection && (
          <div className="add-memory-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={onCreateCollection}>New collection</button>
          </div>
        )}
      </div>
    </div>
  );
}
