'use client';

interface FilterChipsProps {
    options: string[];
    active: string;
    onChange: (value: string) => void;
}

export function FilterChips({ options, active, onChange }: FilterChipsProps) {
    return (
        <div className="filter-chips" role="tablist" aria-label="Filters">
            {options.map((option) => (
                <button
                    key={option}
                    type="button"
                    role="tab"
                    aria-selected={active === option}
                    className={`filter-chip ${active === option ? 'filter-chip-active' : ''}`}
                    onClick={() => onChange(option)}
                >
                    {option}
                </button>
            ))}
        </div>
    );
}