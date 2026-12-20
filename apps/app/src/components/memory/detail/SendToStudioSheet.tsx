'use client';

import { useRouter } from 'next/navigation';
import type { StudioCategory } from '@memoryos/api-client';
import { MemorySheet } from './MemorySheet';

const OPTIONS: Array<{ category: StudioCategory; label: string; detail: string }> = [
  { category: 'POSTER', label: 'Poster', detail: 'Print-ready artwork' },
  { category: 'CARD', label: 'Card', detail: 'A memory card' },
  { category: 'WALLPAPER', label: 'Wallpaper', detail: 'A phone background' },
  { category: 'SOCIAL', label: 'Story slide', detail: 'A social story frame' },
];

export function SendToStudioSheet({
  memoryId,
  onClose,
}: {
  memoryId: string;
  onClose: () => void;
}) {
  const router = useRouter();

  return (
    <MemorySheet title="Send to Studio" label="This memory becomes the source." onClose={onClose}>
      <div className="mdx-sheet-list">
        {OPTIONS.map((option) => (
          <button
            key={option.category}
            type="button"
            className="mdx-sheet-item"
            onClick={() => {
              onClose();
              router.push(`/studio/create?sourceType=MEMORY&sourceId=${encodeURIComponent(memoryId)}&category=${option.category}`);
            }}
          >
            {option.label}
            <small>{option.detail}</small>
          </button>
        ))}
      </div>
    </MemorySheet>
  );
}
