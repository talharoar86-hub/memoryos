import type { Metadata, Viewport } from 'next';
import { SafeClerkProvider } from '../components/SafeClerkProvider';
import { Providers } from '../components/Providers';
import './globals.css';

export const viewport: Viewport = {
  themeColor: '#3B1F38',
};

export const metadata: Metadata = {
  title: 'MemoryOS',
  description: 'Your story starts here.',
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192x192.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="MemoryOS" />
      </head>
      <body>
        <SafeClerkProvider>
          <Providers>
            {children}
          </Providers>
        </SafeClerkProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

function ServiceWorkerRegistrar() {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration failed; app still works without offline support
      });
    });
  }
  return null;
}