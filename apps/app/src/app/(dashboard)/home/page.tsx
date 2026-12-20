'use client';

import { useUser } from '@clerk/nextjs';
import { useHomeDashboard } from '@/hooks/useData';
import { useCreateFlow } from '@/components/CreateFlow';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';
import { HomeScreen, HomeWelcome } from '@/components/home/HomeScreen';

export default function HomePage() {
  const { user } = useUser();
  const { openHub } = useCreateFlow();
  const { data, loading, error, refreshError, refetch } = useHomeDashboard();
  const firstName = user?.firstName || 'there';

  return (
    <div className="hb">
      {refreshError && (
        <p className="hb-refresh" role="status">
          Couldn’t refresh. Showing saved home.
          <button type="button" onClick={refetch}>Retry</button>
        </p>
      )}
      <HomeWelcome firstName={firstName} onCreate={openHub} />
      {loading && !data ? (
        <LoadingState variant="cards" count={3} />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={refetch} />
      ) : data ? (
        <HomeScreen data={data} />
      ) : null}
    </div>
  );
}
