'use client';

/**
 * Professional default collection cover artwork.
 *
 * Rendered whenever a collection has no uploaded cover image: a soft,
 * light-theme composition (blurred color blobs + fine dot grid) with a
 * centered white chip holding a folder-and-heart glyph — the visual
 * signature of a "collection" across the app.
 *
 * Purely decorative; the parent must set `aria-hidden` when the banner
 * carries no semantic content.
 */
export function CollectionCoverArt({ iconSize = 30 }: { iconSize?: number }) {
  return (
    <span className="collection-cover-art" aria-hidden="true">
      <span className="collection-cover-art-blob collection-cover-art-blob-a" />
      <span className="collection-cover-art-blob collection-cover-art-blob-b" />
      <span className="collection-cover-art-dots" />
      <span className="collection-cover-art-chip">
        <svg
          width={iconSize}
          height={iconSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
          <path
            d="M12 15.2s-2.6-1.62-2.6-3.38a1.52 1.52 0 0 1 2.6-1.06 1.52 1.52 0 0 1 2.6 1.06c0 1.76-2.6 3.38-2.6 3.38z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      </span>
    </span>
  );
}

/** Small folder glyph used next to the collection name. */
export function CollectionFolderIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}
