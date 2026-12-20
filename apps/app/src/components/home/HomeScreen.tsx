'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HomeDashboard } from '@memoryos/api-client';
import { SectionHeader } from '@/components/SectionHeader';
import { collectionBannerSrc, defaultCoverFor } from '@/lib/collectionCategory';

type Dashboard = HomeDashboard;
type OnThisDayItem = Dashboard['onThisDay'][number];
type ActivityItem = Dashboard['activity'][number];
type CollectionItem = Dashboard['collections'][number];

function coverSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  if (!url.includes('/api/')) return url;
  return url.includes('?') ? `${url}&w=400` : `${url}?w=400`;
}

function monthDay(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function yearsLabel(yearsAgo: number): string {
  if (yearsAgo <= 0) return 'From this day';
  if (yearsAgo === 1) return '1 year ago';
  return `${yearsAgo} years ago`;
}

function excerpt(value: string | null | undefined): string {
  const text = (value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= 110) return text;
  return `${text.slice(0, 107)}…`;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function activityHref(activity: ActivityItem): string {
  const collectionId = activity.collectionId;
  switch (activity.entityType) {
    case 'MEMORY':
      return activity.entityId ? `/memories/${activity.entityId}` : `/collection/${collectionId}`;
    case 'STORY':
      return activity.entityId ? `/collection/${collectionId}/story/${activity.entityId}` : `/collection/${collectionId}/story`;
    case 'WRAPPED':
      return activity.entityId ? `/collection/${collectionId}/wrapped/${activity.entityId}` : `/collection/${collectionId}/wrapped`;
    default:
      return `/collection/${collectionId}/activity`;
  }
}

function activitySentence(eventType: string, actor: string): string {
  switch (eventType) {
    case 'MEMORY_UPDATED':
    case 'MEMORY_CREATED':
    case 'MEMORY_KEPT':
      return `${actor} added a memory`;
    case 'STORY_UPDATED':
      return `${actor} generated a story`;
    case 'WRAPPED_UPDATED':
      return `${actor} created a Wrapped`;
    case 'CONTRIBUTION_ADDED':
    case 'STORY_CONTRIBUTION_ADDED':
      return `${actor} added to a story`;
    case 'MEDIA_ADDED':
      return `${actor} added media`;
    case 'MEMBER_JOINED':
      return `${actor} joined a collection`;
    case 'INVITE_SENT':
      return `${actor} sent an invite`;
    default:
      return `${actor} ${eventType.replace(/_/g, ' ').toLowerCase()}`;
  }
}

function EmptyPanel({ src, title, text }: { src: string; title: string; text: string }) {
  return (
    <div className="hb-empty">
      <img src={src} alt="" width={84} height={64} />
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </div>
  );
}

function CollectionCard({ collection }: { collection: CollectionItem }) {
  const [failed, setFailed] = useState(false);
  const uploaded = coverSrc(collection.coverImageUrl);
  const src = !uploaded || failed
    ? defaultCoverFor(collection.category, collection.id)
    : uploaded;
  return (
    <Link href={`/collection/${collection.id}`} className="hb-collection">
      <div className="hb-collection-cover">
        <img src={src} alt="" onError={() => { if (uploaded) setFailed(true); }} />
      </div>
      <h3>{collection.title}</h3>
      <p className="hb-collection-meta">{countLabel(collection.memoryCount, 'memory', 'memories')}</p>
      <p className="hb-collection-meta">
        {countLabel(collection.storyCount, 'story', 'stories')} · {countLabel(collection.wrappedCount, 'Wrapped', 'Wrapped')}
      </p>
    </Link>
  );
}

function OnThisDayCard({ item }: { item: OnThisDayItem }) {
  const when = monthDay(item.date);
  const detail = excerpt(item.description);
  const context = `${yearsLabel(item.yearsAgo)} in ${item.collectionTitle}`;
  return (
    <Link href={item.href} className="hb-otd">
      <span className="hb-otd-scrim">
        {when && (
          <span className="hb-otd-date">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M3 10h18M8 2v4M16 2v4" />
            </svg>
            {when}
          </span>
        )}
        <h3>{item.title}</h3>
        <p>{detail || context}</p>
        {detail && <p className="hb-otd-context">{context}</p>}
        <span className="hb-otd-btn">View memory</span>
      </span>
    </Link>
  );
}

function ActivityRow({ activity }: { activity: ActivityItem }) {
  const actor = activity.actor?.displayName || 'Someone';
  const when = formatRelativeTime(activity.createdAt);
  return (
    <Link href={activityHref(activity)} className="hb-activity-row">
      <span className="hb-activity-avatar" aria-hidden="true">
        {activity.actor?.avatarUrl ? (
          <img src={activity.actor.avatarUrl} alt="" />
        ) : (
          actor.slice(0, 1).toUpperCase()
        )}
      </span>
      <span className="hb-activity-copy">
        <strong>{activitySentence(activity.eventType, actor)}</strong>
        <span>{activity.collectionTitle}{when ? ` · ${monthDay(activity.createdAt) || ''}` : ''}</span>
      </span>
      {when && <time className="hb-activity-time" dateTime={activity.createdAt}>{when}</time>}
    </Link>
  );
}

export function HomeWelcome({
  firstName,
  onCreate,
}: {
  firstName: string;
  onCreate: () => void;
}) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <section className="hb-welcome" aria-labelledby="home-create-heading">
      <div className="hb-welcome-copy">
        <p className="hb-welcome-kicker">New collection</p>
        <h1 id="home-create-heading">{greeting}, {firstName} <span aria-hidden="true">✨</span></h1>
        <p>Start a collection for the people and moments you want to keep together.</p>
        <button type="button" className="hb-welcome-btn" onClick={onCreate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            <line x1="12" y1="11" x2="12" y2="17" />
            <line x1="9" y1="14" x2="15" y2="14" />
          </svg>
          Create Collection
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <img className="hb-welcome-art" src="/home/create-collection-mascot.jpg" alt="" />
    </section>
  );
}

export function HomeScreen({
  data,
}: {
  data: Dashboard;
}) {
  const router = useRouter();
  const collections = data.collections || [];
  const activity = data.activity || [];
  const onThisDay = data.onThisDay || [];
  const cont = data.continueWhereLeftOff;
  const continueCollection = cont ? collections.find((collection) => collection.id === cont.collectionId) : undefined;
  const sharedOtdCollection = onThisDay.length > 0 && onThisDay.every((item) => item.collectionId === onThisDay[0].collectionId)
    ? onThisDay[0].collectionId
    : null;

  return (
    <>
      <section>
        <SectionHeader
          title="Your collections"
          viewAllLabel={data.collectionCount > 0 ? `View all (${data.collectionCount})` : undefined}
          onViewAll={data.collectionCount > 0 ? () => router.push('/collections') : undefined}
        />
        {collections.length === 0 ? (
          <EmptyPanel
            src="/home/empty-collections.svg"
            title="No collections yet"
            text="Create one, then import a chat or add a memory."
          />
        ) : (
          <div className="hb-rail">
            {collections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        )}
      </section>

      {data.attention && data.attention.length > 0 && (
        <section>
          <SectionHeader title="Needs your attention" />
          <ul className="hb-rail">
            {data.attention.slice(0, 3).map((item) => (
              <li key={item.id}>
                <Link href={item.href}>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cont && (
        <section>
          <SectionHeader title="Continue where you left off" />
          <Link href={`/collection/${cont.collectionId}`} className="hb-continue">
            <span className="hb-continue-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="3" width="12" height="18" rx="2" />
                <path d="M10 7h4" />
              </svg>
            </span>
            <span className="hb-continue-copy">
              <strong>{cont.collectionTitle}</strong>
              <span>Open this collection to continue</span>
            </span>
            <img
              className="hb-continue-thumb"
              src={collectionBannerSrc(continueCollection?.coverImageUrl, continueCollection?.category, cont.collectionId)}
              alt=""
            />
          </Link>
        </section>
      )}

      <section>
        <SectionHeader
          title="On this day"
          viewAllLabel={sharedOtdCollection ? 'View all' : undefined}
          onViewAll={sharedOtdCollection ? () => router.push(`/collection/${sharedOtdCollection}/on-this-day`) : undefined}
        />
        {onThisDay.length === 0 ? (
          <EmptyPanel
            src="/home/empty-on-this-day.svg"
            title="Nothing from this date yet"
            text="Memories from past years on today’s date will show up here."
          />
        ) : (
          <div className="hb-otd-list">
            {onThisDay.map((item) => (
              <OnThisDayCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionHeader
          title="Recent activity"
          viewAllLabel={activity[0] ? 'View all' : undefined}
          onViewAll={activity[0] ? () => router.push(`/collection/${activity[0].collectionId}/activity`) : undefined}
        />
        {activity.length === 0 ? (
          <EmptyPanel
            src="/home/empty-activity.svg"
            title="No activity yet"
            text="Memories, stories, and new members will appear here."
          />
        ) : (
          <div className="hb-activity">
            {activity.map((item) => (
              <ActivityRow key={item.id} activity={item} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
