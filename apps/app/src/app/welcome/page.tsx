'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiClient, authReady } from '@memoryos/api-client';

export const dynamic = 'force-dynamic';

export default function WelcomePage() {
  const router = useRouter();
  const [hasRelationship, setHasRelationship] = useState<boolean | null>(null);

  useEffect(() => {
    authReady.then(async () => {
      try {
        const relationships = await apiClient.getRelationships();
        setHasRelationship(relationships.length > 0);
      } catch {
        setHasRelationship(false);
      }
    });
  }, []);

  const handleContinue = () => {
    if (hasRelationship === null) return;
    router.push(hasRelationship ? '/home' : '/onboarding');
  };

  return (
    <div className="welcome-page">
      <div className="welcome-content">
        <div className="welcome-logo">
          <svg width="64" height="64" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="24" cy="24" r="22" stroke="#3B1F38" strokeWidth="2" fill="none"/>
            <circle cx="24" cy="24" r="16" stroke="#E89AAE" strokeWidth="1.5" fill="none" opacity="0.6"/>
            <circle cx="24" cy="24" r="8" fill="#3B1F38"/>
          </svg>
        </div>
        <h1 className="welcome-heading">Welcome to MemoryOS.</h1>
        <p className="welcome-subheading">Your story starts here.</p>
        <div className="welcome-cta">
          <button
            onClick={handleContinue}
            className="welcome-button"
            disabled={hasRelationship === null}
          >
            {hasRelationship === false ? 'Create our story' : 'Continue'}
          </button>
        </div>
        <p className="welcome-secondary">
          You are one step away from creating your first memory story.
        </p>
      </div>
    </div>
  );
}