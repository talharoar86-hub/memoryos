'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@memoryos/api-client';
import { useRelationship } from '@/contexts/RelationshipContext';

export const dynamic = 'force-dynamic';

export default function OnboardingPage() {
  const router = useRouter();
  const [partnerName, setPartnerName] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refetch } = useRelationship();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await apiClient.createRelationship({
        partnerName: partnerName || undefined,
        anniversaryDate: anniversaryDate || undefined,
      });
      
      await refetch();
      router.push('/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create relationship');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-page">
      <div className="onboarding-bg-gradient" />
      <div className="onboarding-content">
        <div className="onboarding-card">
          <div className="onboarding-header">
            <div className="onboarding-logo">
              <svg width="56" height="56" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="24" cy="24" r="22" stroke="#3B1F38" strokeWidth="2" fill="none" />
                <circle cx="24" cy="24" r="16" stroke="#E89AAE" strokeWidth="1.5" fill="none" opacity="0.6" />
                <circle cx="24" cy="24" r="8" fill="#3B1F38" />
              </svg>
            </div>
            <h1 className="onboarding-title">Create Our Story</h1>
            <p className="onboarding-subtitle">
              Let&apos;s set up your relationship space. This will be your private corner for memories, stories, and everything in between.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="onboarding-form">
            <div className="onboarding-field">
              <label htmlFor="partnerName" className="onboarding-label">
                Partner&apos;s Name
              </label>
              <div className="onboarding-input-wrapper">
                <span className="onboarding-input-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </span>
                <input
                  id="partnerName"
                  type="text"
                  className="onboarding-input"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Who is this journey for?"
                  required
                />
              </div>
            </div>

            <div className="onboarding-field">
              <label htmlFor="anniversaryDate" className="onboarding-label">
                Relationship Start Date <span className="onboarding-optional">(optional)</span>
              </label>
              <div className="onboarding-input-wrapper">
                <span className="onboarding-input-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </span>
                <input
                  id="anniversaryDate"
                  type="date"
                  className="onboarding-input"
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="onboarding-error">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {error}
              </div>
            )}

            <button type="submit" className="onboarding-submit" disabled={loading}>
              {loading ? (
                <span className="onboarding-spinner" />
              ) : (
                'Create Relationship'
              )}
            </button>
          </form>

          <p className="onboarding-footer">
            You can always update this later in settings.
          </p>
        </div>
      </div>
    </div>
  );
}
