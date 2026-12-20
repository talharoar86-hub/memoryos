'use client';

export function MemoryDetailHeader({
  onBack,
  onFavorite,
  onShare,
  isFavorite,
  favoriteLoading,
  onOpenMenu,
  title,
  backLabel = 'Back',
}: {
  onBack: () => void;
  onFavorite?: () => void;
  onShare?: () => void;
  isFavorite?: boolean;
  favoriteLoading?: boolean;
  onOpenMenu?: () => void;
  title?: string;
  backLabel?: string;
}) {
  return (
    <div className="mdx-top">
      <button type="button" className="mdx-icon-btn" onClick={onBack} aria-label={backLabel}>
        <BackIcon />
      </button>
      {title && <h1 className="mdx-flow-title">{title}</h1>}
      {title && !(onFavorite || onShare || onOpenMenu) && <span className="mdx-flow-spacer" aria-hidden="true" />}
      {(onFavorite || onShare || onOpenMenu) && (
        <div className="mdx-top-actions">
          {onFavorite && (
            <button
              type="button"
              className={`mdx-icon-btn${isFavorite ? ' mdx-icon-btn-favorite' : ''}`}
              onClick={onFavorite}
              disabled={favoriteLoading}
              aria-label={isFavorite ? 'Remove favorite' : 'Favorite'}
              aria-pressed={isFavorite}
            >
              <HeartIcon filled={!!isFavorite} />
            </button>
          )}
          {onShare && (
            <button type="button" className="mdx-icon-btn" onClick={onShare} aria-label="Share">
              <ShareIcon />
            </button>
          )}
          {onOpenMenu && (
            <button type="button" className="mdx-icon-btn" onClick={onOpenMenu} aria-label="More" aria-haspopup="dialog">
              <MoreIcon />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function BackIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.59 13.51l6.83 3.98" />
      <path d="M15.41 6.51l-6.82 3.98" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}
