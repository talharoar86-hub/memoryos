'use client';

interface LoadingStateProps {
  variant?: 'cards' | 'list' | 'full';
  count?: number;
  message?: string;
}

export function LoadingState({
  variant = 'cards',
  count = 3,
  message,
}: LoadingStateProps) {
  if (variant === 'full') {
    return (
      <div className="loading-state loading-state-full">
        <div className="loading-spinner" />
        <p className="loading-text">{message || 'Loading your memories...'}</p>
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div className="loading-state loading-state-list">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skeleton-row">
            <div className="skeleton skeleton-circle" />
            <div className="skeleton-lines">
              <div className="skeleton skeleton-line skeleton-line-short" />
              <div className="skeleton skeleton-line" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="loading-state loading-state-cards">
      {message && <p className="loading-text">{message}</p>}
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton skeleton-block" />
          <div className="skeleton skeleton-line skeleton-line-short" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line skeleton-line-medium" />
        </div>
      ))}
    </div>
  );
}
