import type { Metadata } from 'next';
import './globals.css';
import { Shell } from '@/components/shell/Shell';

export const metadata: Metadata = {
  title: {
    default: 'MemoryOS Admin',
    template: '%s · MemoryOS Admin',
  },
  description: 'Operations dashboard for MemoryOS users, collections, imports, AI, and revenue.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
