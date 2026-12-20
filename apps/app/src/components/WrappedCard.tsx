'use client';

interface WrappedCardProps {
    title: string;
    year: string;
    memoryCount: number;
    conversationCount: number;
    createdDate: string;
    onOpen?: () => void;
}

export function WrappedCard({
    title,
    year,
    memoryCount,
    conversationCount,
    createdDate,
    onOpen,
}: WrappedCardProps) {
    return (
        <div className="wrapped-card" onClick={onOpen}>
            <div className="wrapped-card-gradient">
                <div className="wrapped-card-content">
                    <span className="wrapped-card-label">OUR {year}</span>
                    <h4 className="wrapped-card-title">{title}</h4>

                    <div className="wrapped-card-stats">
                        <div className="wrapped-card-stat">
                            <span className="wrapped-card-stat-value">{memoryCount}</span>
                            <span className="wrapped-card-stat-label">messages</span>
                        </div>
                        <div className="wrapped-card-stat-divider" />
                        <div className="wrapped-card-stat">
                            <span className="wrapped-card-stat-value">{conversationCount}</span>
                            <span className="wrapped-card-stat-label">active days</span>
                        </div>
                    </div>

                    <div className="wrapped-card-footer">
                        <span className="wrapped-card-date">Made {createdDate}</span>
                        <span className="wrapped-card-view">
                            View
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M5 12h14" />
                                <path d="M12 5l7 7-7 7" />
                            </svg>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
