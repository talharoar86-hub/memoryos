'use client';

import { ClerkProvider } from '@clerk/nextjs';
import { ReactNode, useEffect, useState } from 'react';

interface SafeClerkProviderProps {
  children: ReactNode;
}

export function SafeClerkProvider({ children }: SafeClerkProviderProps) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!publishableKey) {
    if (mounted) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
          fontFamily: '"Segoe UI", sans-serif',
          color: '#171318',
          backgroundColor: '#FFF9F7',
        }}>
          <div style={{
            maxWidth: '420px',
            width: '100%',
            padding: '32px',
            borderRadius: '24px',
            border: '1px solid #E4E2DD',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
            textAlign: 'center',
          }}>
            <h1 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
              Clerk configuration required
            </h1>
            <p style={{ fontSize: '14px', color: '#6B655A', lineHeight: 1.6, marginBottom: '16px' }}>
              Set <code style={{ background: '#F5D8D0', padding: '2px 6px', borderRadius: '4px', fontSize: '13px' }}>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> in your <code style={{ background: '#F5D8D0', padding: '2px 6px', borderRadius: '4px', fontSize: '13px' }}>.env.local</code> file.
            </p>
            <p style={{ fontSize: '13px', color: '#6B655A', lineHeight: 1.6 }}>
              Get your key from the{' '}
              <a href="https://dashboard.clerk.com/last-active?path=api-keys" target="_blank" rel="noopener noreferrer" style={{ color: '#E89AAE', textDecoration: 'underline' }}>
                Clerk Dashboard
              </a>
              .
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/welcome"
      signUpFallbackRedirectUrl="/welcome"
      afterSignOutUrl="/sign-in"
    >
      {children}
    </ClerkProvider>
  );
}