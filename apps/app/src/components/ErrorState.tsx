'use client';

interface ErrorStateProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
}

export function ErrorState({
    title = 'Something went wrong',
    message = 'We couldn\'t load your data. Please try again.',
    onRetry,
}: ErrorStateProps) {
    return (
        <div className="error-state">
            <div className="error-state-icon">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="24" cy="24" r="20" stroke="#E4E2DD" strokeWidth="2" fill="none" />
                    <path d="M24 14 L24 26" stroke="#E89AAE" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="24" cy="32" r="2" fill="#E89AAE" />
                </svg>
            </div>
            <h3 className="error-state-title">{title}</h3>
            <p className="error-state-text">{message}</p>
            {onRetry && (
                <button className="btn btn-secondary" onClick={onRetry}>
                    Try Again
                </button>
            )}
        </div>
    );
}