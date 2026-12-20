'use client';

interface SectionHeaderProps {
    title: string;
    viewAllLabel?: string;
    onViewAll?: () => void;
}

export function SectionHeader({ title, viewAllLabel = 'View all', onViewAll }: SectionHeaderProps) {
    return (
        <div className="section-header">
            <h3 className="section-header-title">{title}</h3>
            {onViewAll && (
                <button className="section-header-link" onClick={onViewAll}>
                    {viewAllLabel}
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14" />
                        <path d="M12 5l7 7-7 7" />
                    </svg>
                </button>
            )}
        </div>
    );
}