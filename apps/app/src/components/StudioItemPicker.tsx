'use client';

export interface StudioSourceItem {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
}

interface StudioItemPickerProps {
  items: StudioSourceItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyLabel?: string;
}

export function StudioItemPicker({ items, selectedId, onSelect, emptyLabel }: StudioItemPickerProps) {
  if (items.length === 0) {
    return (
      <div className="studio-item-picker-empty">
        {emptyLabel || 'No items available for this source yet.'}
      </div>
    );
  }

  return (
    <div className="studio-item-picker">
      <div className="studio-item-picker-grid">
        {items.map((item) => {
          const isSelected = selectedId === item.id;
          return (
            <div
              key={item.id}
              className={`studio-item-option ${isSelected ? 'studio-item-option-selected' : ''}`}
              onClick={() => onSelect(item.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(item.id);
                }
              }}
            >
              <div className="studio-item-thumb">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.title} />
                ) : (
                  <div className="studio-item-thumb-placeholder">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                  </div>
                )}
                {isSelected && (
                  <div className="studio-item-check">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                )}
              </div>
              <div className="studio-item-meta">
                <div className="studio-item-title">{item.title || 'Untitled'}</div>
                {item.subtitle ? <div className="studio-item-subtitle">{item.subtitle}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
