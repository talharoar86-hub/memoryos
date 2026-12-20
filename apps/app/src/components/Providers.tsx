'use client';

import { ReactNode, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';
import { apiClient, setTokenProvider, setAuthReady } from '@memoryos/api-client';
import { RelationshipProvider } from '@/contexts/RelationshipContext';

export function Providers({ children }: { children: ReactNode }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    setTokenProvider(() => getToken());
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      setAuthReady();
      return;
    }

    apiClient.syncUser().then(() => {
      setAuthReady();
    }).catch(() => {
      setAuthReady();
    });
  }, [isLoaded, isSignedIn]);

  return (
    <RelationshipProvider enabled={isLoaded && !!isSignedIn}>
      {children}
    </RelationshipProvider>
  );
}