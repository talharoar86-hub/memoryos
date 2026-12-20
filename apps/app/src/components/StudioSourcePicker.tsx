'use client';

interface StudioSourcePickerProps {
  supportedTypes: string[];
  selected: string | null;
  onSelect: (type: string) => void;
}

const SOURCE_CONFIG: Record<string, { icon: JSX.Element; label: string; description: string }> = {
  MEMORY: {
    label: 'Memories',
    description: 'From your saved memories',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    ),
  },
  STORY: {
    label: 'Stories',
    description: 'From your stories',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  WRAPPED: {
    label: 'Wrapped',
    description: 'From your yearly Wrapped',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  MANUAL: {
    label: 'Manual',
    description: 'Enter details yourself',
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    ),
  },
};

export function StudioSourcePicker({ supportedTypes, selected, onSelect }: StudioSourcePickerProps) {
  const availableTypes = supportedTypes.filter((type) => SOURCE_CONFIG[type]);

  if (availableTypes.length === 0) {
    return null;
  }

  return (
    <div className="studio-source-picker">
      <div className="studio-source-picker-title">Choose what this should come from</div>
      <div className="studio-source-options">
        {availableTypes.map((type) => {
          const config = SOURCE_CONFIG[type];
          const isSelected = selected === type;

          return (
            <div
              key={type}
              className={`studio-source-card ${isSelected ? 'studio-source-card-selected' : ''}`}
              onClick={() => onSelect(type)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(type);
                }
              }}
            >
              <div className="studio-source-card-icon">{config.icon}</div>
              <div className="studio-source-card-title">{config.label}</div>
              <div className="studio-source-card-desc">{config.description}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
