'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useOnThisDay } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export default function OnThisDayPage() {
  const params = useParams();
  const id = params.id as string;
  const { data, loading, error, refetch } = useOnThisDay(id);

  return (
    <>
      <section className="collab-section">
        <h2>On This Day</h2>
        {loading && !data ? (
          <LoadingState variant="list" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={refetch} />
        ) : !data?.hasContent ? (
          <p>Nothing from this date yet. Your story will keep growing.</p>
        ) : (
          <>
            {data.memories.map((m) => (
              <article key={m.id} className="collab-card">
                <p>{m.yearsAgo} {m.yearsAgo === 1 ? 'year' : 'years'} ago</p>
                <h3>{m.title}</h3>
                {m.description && <p>{m.description}</p>}
                <Link className="btn btn-primary" href={m.href}>Relive This Moment</Link>
                <Link className="btn btn-secondary" href={`${m.href}#your-side`}>Add Your Side</Link>
              </article>
            ))}
            {data.conversationDays.map((d) => (
              <article key={String(d.date)} className="collab-card">
                <p>{d.yearsAgo} {d.yearsAgo === 1 ? 'year' : 'years'} ago</p>
                {d.excerpt && <blockquote>“{d.excerpt}”</blockquote>}
                <p>You exchanged {d.messageCount} messages that day.</p>
              </article>
            ))}
          </>
        )}
      </section>
    </>
  );
}
