'use client';

import React from 'react';

interface EmptyStateProps {
    icon: React.ReactNode;
    title: string;
    description: string;
    actionLabel?: string;
    onAction?: () => void;
    secondaryActionLabel?: string;
    onSecondaryAction?: () => void;
    compact?: boolean;
}

export function EmptyState({
    icon,
    title,
    description,
    actionLabel,
    onAction,
    secondaryActionLabel,
    onSecondaryAction,
    compact = false,
}: EmptyStateProps) {
    return (
        <div className={`empty-state ${compact ? 'empty-state-compact' : ''}`}>
            <div className="empty-state-icon">{icon}</div>
            <h3 className="empty-state-title">{title}</h3>
            <p className="empty-state-text">{description}</p>
            {(actionLabel || secondaryActionLabel) && (
                <div className="empty-state-actions">
                    {actionLabel && (
                        <button className="btn btn-primary" onClick={onAction}>
                            {actionLabel}
                        </button>
                    )}
                    {secondaryActionLabel && (
                        <button className="btn btn-secondary" onClick={onSecondaryAction}>
                            {secondaryActionLabel}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}