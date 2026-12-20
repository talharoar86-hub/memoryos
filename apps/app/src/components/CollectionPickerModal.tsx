'use client';

import { useState, useEffect } from 'react';
import { MemoryCollection } from '@memoryos/api-client';

interface CollectionPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (collection: MemoryCollection) => void;
  collections: MemoryCollection[];
  loading: boolean;
}

function formatDate(dateStr: string | null): string {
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

export default function CollectionPickerModal({ isOpen, onClose, onSelect, collections, loading }: CollectionPickerModalProps) {
    const [selectedId, setSelectedId] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) {
            setSelectedId(null);
        }
    }, [isOpen]);

    const handleContinue = () => {
        const selected = collections.find(c => c.id === selectedId);
        if (selected) {
            onSelect(selected);
        }
    };

    const selectedCollection = collections.find(c => c.id === selectedId);
    const canContinue = !!selectedCollection && (selectedCollection.keptMemoryCount || 0) > 0;

    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content collection-picker-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-header-text">
                        <h2 className="modal-title">Create a Story</h2>
                        <p className="modal-subtitle">Choose the memories you&apos;d like to turn into a story.</p>
                    </div>
                    <button className="modal-close" onClick={onClose}>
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
                            <p className="loading-text">Loading collections...</p>
                        </div>
                    ) : collections.length === 0 ? (
                        <div className="collection-picker-empty">
                            <p className="collection-picker-empty-title">No collections yet</p>
                            <p className="collection-picker-empty-text">Upload a chat file to create your first collection of memories.</p>
                        </div>
                    ) : (
                        <div className="collection-picker-list">
                            {collections.map((collection) => {
                                const hasKeptMemories = (collection.keptMemoryCount || 0) > 0;
                                const isSelected = selectedId === collection.id;

                                return (
                                    <button
                                        key={collection.id}
                                        className={`collection-picker-card ${isSelected ? 'collection-picker-card-selected' : ''} ${!hasKeptMemories ? 'collection-picker-card-disabled' : ''}`}
                                        onClick={() => hasKeptMemories && setSelectedId(collection.id)}
                                        disabled={!hasKeptMemories}
                                    >
                                        <div className="collection-picker-card-header">
                                            <div className="collection-picker-card-icon">
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                                    <polyline points="17 8 12 3 7 8" />
                                                    <line x1="12" y1="3" x2="12" y2="15" />
                                                </svg>
                                            </div>
                                            <div className="collection-picker-card-info">
                                                <span className="collection-picker-card-date">{formatDate(collection.date)}</span>
                                                <span className="collection-picker-card-source">{collection.source}</span>
                                                {collection.filename && (
                                                    <span className="collection-picker-card-filename">{collection.filename}</span>
                                                )}
                                            </div>
                                            {isSelected && (
                                                <div className="collection-picker-card-check">
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="20 6 9 17 4 12" />
                                                    </svg>
                                                </div>
                                            )}
                                        </div>
                                        <div className="collection-picker-card-footer">
                                            <span className={`collection-picker-card-count ${hasKeptMemories ? 'collection-picker-card-count-active' : 'collection-picker-card-count-disabled'}`}>
                                                {collection.keptMemoryCount || 0} saved memories
                                            </span>
                                            {!hasKeptMemories && (
                                                <span className="collection-picker-card-hint">No saved memories yet</span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {selectedCollection && (
                    <div className="modal-footer">
                        <div className="collection-picker-summary">
                            <span className="collection-picker-summary-label">Selected:</span>
                            <span className="collection-picker-summary-value">
                                {formatDate(selectedCollection.date)} · {selectedCollection.source}
                            </span>
                            <span className="collection-picker-summary-count">
                                {selectedCollection.keptMemoryCount || 0} memories
                            </span>
                        </div>
                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={onClose}>
                                Cancel
                            </button>
                            <button className="btn btn-primary" onClick={handleContinue} disabled={!canContinue}>
                                Continue
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}