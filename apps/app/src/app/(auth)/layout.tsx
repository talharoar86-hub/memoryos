import { Suspense } from 'react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-layout">
      <Suspense fallback={<div className="auth-loading" />}>
        {children}
      </Suspense>
    </div>
  );
}