'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  buildWrappedStory,
  type AwardKey,
  type MediaKey,
  type RecordKey,
  type StoryInput,
  type StoryModel,
} from '@/components/wrapped/family/familyWrappedModel';

const SCREEN_IDS = ['cover', 'stats', 'activity', 'ranks', 'awards', 'words', 'rhythm', 'records', 'media', 'story', 'timeline', 'share'] as const;
type ScreenId = (typeof SCREEN_IDS)[number];

const SCREEN_TITLES: Record<ScreenId, string> = {
  cover: 'Wrapped Cover',
  stats: 'Our Top Stats',
  activity: 'Our Activity',
  ranks: 'Ranked by Messages',
  awards: 'Most Likely To...',
  words: 'Words That Define Us',
  rhythm: 'Our Rhythm',
  records: 'Our Records',
  media: 'Media & Emoji Highlights',
  story: 'The Story So Far',
  timeline: 'Conversation Timeline',
  share: 'Share Your Wrapped',
};

export interface FamilyWrappedProps extends StoryInput {
  wrappedId: string;
  onBack: () => void;
  onDownload: () => void;
  onShare: () => void;
  onCreateAnother: () => void;
  downloadState: 'idle' | 'downloading' | 'done';
  feedback: string | null;
}

function hashName(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

function useCountUp(value: number, animate: boolean): number {
  const [shown, setShown] = useState(animate ? 0 : value);
  useEffect(() => {
    if (!animate) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, value]);
  return shown;
}

function BrandMark() {
  return (
    <p className="fw-brand">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill="#96365f" />
      </svg>
      MemoryOS
    </p>
  );
}

function PersonAvatar({ name, size = 64 }: { name: string; size?: number }) {
  const variant = hashName(name) % 6;
  const cloth = ['#e7a0b6', '#c47b8a', '#d7a3c4', '#e7b7a8', '#c98aa4', '#b989b4'][variant];
  const hair = ['#8d3d62', '#5c3b45', '#6d4d78', '#7a4e3a', '#51213f', '#6a4a62'][variant];
  return (
    <svg className="fw-avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="#fff6f8" stroke="#f3d5de" />
      <path d="M12 56c3-16 37-16 40 0" fill={cloth} />
      <circle cx="32" cy="28" r="12" fill="#f3c7b8" />
      {variant === 0 ? (
        <path d="M18 30c1-16 27-18 30 1-2 8-6 10-8 8-5-7-12-7-16 0-2 2-6 1-6-9z" fill={hair} />
      ) : (
        <path d="M20 27c1-12 23-14 25 0 0 5-3 7-5 5-4-7-12-7-15 0-2 2-5 0-5-5z" fill={hair} />
      )}
      <circle cx="28" cy="28" r="1.2" fill="#51213f" />
      <circle cx="36" cy="28" r="1.2" fill="#51213f" />
    </svg>
  );
}

function Floral({ className = '' }: { className?: string }) {
  return <img className={`fw-floral ${className}`} src="/wrapped/flowers.svg" alt="" />;
}

function ScreenHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="fw-heading">
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  );
}

function EmptyNote({ children }: { children: string }) {
  return <p className="fw-empty">{children}</p>;
}

function CoverScreen({ story }: { story: StoryModel }) {
  const [artFailed, setArtFailed] = useState(false);
  return (
    <article className="fw-cover">
      <img className="fw-flower fw-flower-tr" src="/wrapped/floral-corner.jpg" alt="" />
      <img className="fw-flower fw-flower-bl" src="/wrapped/floral-corner.jpg" alt="" />
      <h1>{story.title}</h1>
      {story.voices > 0 && <p className="fw-cover-voices">{story.voices === 1 ? '1 voice, one conversation' : `${story.voices} voices, one conversation`}</p>}
      {story.periodLabel && <p className="fw-cover-dates">{story.periodLabel}</p>}
      {artFailed ? <Floral className="fw-cover-fallback" /> : (
        <img
          className="fw-cover-art"
          src="/wrapped/family-portrait.jpg"
          alt=""
          onError={() => setArtFailed(true)}
        />
      )}
      <p className="fw-cover-pill">{story.kindLabel}</p>
    </article>
  );
}

function StatsScreen({ story, animate }: { story: StoryModel; animate: boolean }) {
  const primaryValue = story.messageCount > 0 ? story.messageCount : story.memoryCount;
  const primaryLabel = story.messageCount > 0 ? 'Total Messages' : 'Saved memories';
  const shown = useCountUp(primaryValue, animate && primaryValue > 0);
  const cards = [
    story.mediaCount > 0 ? { label: 'Media Shared', value: formatNumber(story.mediaCount), icon: 'media' as const } : null,
    story.emojiTotal !== null && story.emojiTotal > 0 ? { label: 'Emojis Used', value: formatNumber(story.emojiTotal), icon: 'emoji' as const } : null,
    story.activeDays > 0 ? { label: 'Active Days', value: formatNumber(story.activeDays), icon: 'days' as const } : null,
    story.longestStreak > 0 ? { label: 'Longest Streak', value: `${formatNumber(story.longestStreak)} days`, icon: 'streak' as const } : null,
  ].filter((card): card is { label: string; value: string; icon: 'media' | 'emoji' | 'days' | 'streak' } => !!card);

  return (
    <section>
      <ScreenHeading title="Our Top Stats" subtitle="A quick look at your conversation" />
      {primaryValue > 0 ? (
        <article className="fw-stat-hero">
          <StatIcon name="messages" />
          <p>{primaryLabel}</p>
          <strong>{formatNumber(shown)}</strong>
        </article>
      ) : <EmptyNote>This Wrapped does not have message totals yet.</EmptyNote>}
      {cards.length > 0 && (
        <div className="fw-stat-grid">
          {cards.map((card) => (
            <article key={card.label} className="fw-stat-card">
              <StatIcon name={card.icon} />
              <strong>{card.value}</strong>
              <span>{card.label}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function StatIcon({ name }: { name: 'messages' | 'media' | 'emoji' | 'days' | 'streak' }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (name) {
    case 'messages':
      return <svg {...common}><path d="M5 6h14v9H8l-3 3z" /></svg>;
    case 'media':
      return <svg {...common}><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.4" /><path d="M8 16l3-3 2 2 2-2 3 3" /></svg>;
    case 'emoji':
      return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M8.5 13.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2" /><path d="M9 10h.01M15 10h.01" /></svg>;
    case 'days':
      return <svg {...common}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>;
    case 'streak':
      return <svg {...common}><path d="M12 4c2 3 2 4 0 6 3 0 6 2 6 6a6 6 0 0 1-12 0c0-2 1-4 3-5-1 2 0 3 1 3 0-3 1-6 2-10z" /></svg>;
    default: {
      const unreachable: never = name;
      return unreachable;
    }
  }
}

function ActivityScreen({ story }: { story: StoryModel }) {
  const max = Math.max(...story.activity.map((point) => point.count), 1);
  return (
    <section>
      <ScreenHeading title="Our Activity" subtitle="When we were most active" />
      {story.activity.length === 0 || !story.peakActivityLabel ? (
        <EmptyNote>Activity for this period is not stored on this Wrapped yet. Regenerating it keeps the same chat and fills this chart.</EmptyNote>
      ) : (
        <article className="fw-chart-card">
          <div className="fw-peak">
            <span>Peak {story.activityNoun}</span>
            <strong>{story.peakActivityLabel}</strong>
            <em>{formatNumber(story.peakActivityCount || 0)} messages</em>
          </div>
          <div className="fw-bars" role="img" aria-label={`Activity by ${story.activityNoun}`}>
            {story.activity.map((point) => (
              <div key={point.label} className="fw-bar-col">
                <div
                  className={point.count > 0 && point.count === story.peakActivityCount ? 'fw-bar is-peak' : 'fw-bar'}
                  style={{ height: `${Math.max(point.count > 0 ? 8 : 3, Math.round((point.count / max) * 128))}px` }}
                  title={`${point.label}: ${formatNumber(point.count)} messages`}
                />
                <span>{point.label}</span>
              </div>
            ))}
          </div>
          <p className="fw-chart-note">Each bar counts messages in that {story.activityNoun}. The darker bar is the busiest.</p>
        </article>
      )}
    </section>
  );
}

function RanksScreen({ story }: { story: StoryModel }) {
  const top = story.people.slice(0, 3);
  const rest = story.people.slice(3);
  const showPodium = !story.balanceTitle && top.length >= 3;
  return (
    <section>
      <ScreenHeading
        title={story.balanceTitle ? 'Our Conversation Balance' : 'Ranked by Messages'}
        subtitle={story.balanceTitle ? 'How these messages were shared' : 'Who said what (and how much)'}
      />
      {story.people.length === 0 ? (
        <EmptyNote>No messages could be matched to a name in this Wrapped.</EmptyNote>
      ) : (
        <article className="fw-board">
          {showPodium ? (
            <ol className="fw-podium">
              {top.map((person, index) => (
                <li key={person.name} className={index === 0 ? 'is-first' : ''}>
                  <span className="fw-rank">{index + 1}</span>
                  <PersonAvatar name={person.name} size={index === 0 ? 74 : 62} />
                  <strong>{person.isCurrentUser ? 'You' : person.name}</strong>
                  <em>{formatNumber(person.messageCount)}</em>
                  <span>{person.percent}%</span>
                </li>
              ))}
            </ol>
          ) : null}
          <ol className="fw-rank-list">
            {(showPodium ? rest : story.people).map((person, index) => {
              const rank = showPodium ? index + 4 : index + 1;
              return (
                <li key={person.name}>
                  <span className="fw-rank">{rank}</span>
                  <PersonAvatar name={person.name} size={42} />
                  <div>
                    <strong>{person.isCurrentUser ? 'You' : person.name}</strong>
                    <i style={{ width: `${person.percent > 0 ? Math.max(8, person.percent) : 0}%` }} />
                  </div>
                  <em>{formatNumber(person.messageCount)} · {person.percent}%</em>
                </li>
              );
            })}
          </ol>
          <p className="fw-chart-note">Percent is each person&apos;s share of messages matched to a name.</p>
        </article>
      )}
    </section>
  );
}

function AwardIcon({ kind }: { kind: AwardKey }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (kind) {
    case 'starter':
      return <svg {...common}><path d="M5 16l4-8 3 4 2-3 5 7" /><path d="M4 19h16" /></svg>;
    case 'emoji':
      return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M8.5 13.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2" /></svg>;
    case 'media':
      return <svg {...common}><rect x="4" y="6" width="16" height="12" rx="2" /><circle cx="9" cy="11" r="1.3" /></svg>;
    case 'night':
      return <svg {...common}><path d="M15 4a7 7 0 1 0 5 12 8 8 0 1 1-5-12z" /></svg>;
    case 'reply':
      return <svg {...common}><path d="M5 12h9" /><path d="M11 8l4 4-4 4" /><path d="M5 6v12" /></svg>;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function AwardsScreen({ story }: { story: StoryModel }) {
  return (
    <section>
      <ScreenHeading title="Most Likely To..." subtitle="Because we all have our superpowers" />
      {story.awards.length === 0 ? (
        <EmptyNote>There is not enough pattern in this chat to award a winner. Tied or thin categories stay hidden.</EmptyNote>
      ) : (
        <div className="fw-award-grid">
          {story.awards.map((award) => (
            <article key={award.key} className="fw-award">
              <AwardIcon kind={award.key} />
              <h2>{award.title}</h2>
              <div className="fw-award-person">
                <PersonAvatar name={award.name.split(' & ')[0]} size={36} />
                <strong>{award.name}</strong>
              </div>
            </article>
          ))}
        </div>
      )}
      <Floral />
    </section>
  );
}

function WordsScreen({ story }: { story: StoryModel }) {
  const max = story.words[0]?.count || 1;
  const ordered = [...story.words];
  const cloud: typeof story.words = [];
  ordered.forEach((word, index) => {
    if (index % 2 === 0) cloud.push(word);
    else cloud.unshift(word);
  });
  return (
    <section>
      <ScreenHeading title="Words That Define Us" subtitle={story.balanceTitle ? 'Words you kept coming back to' : "Our group's favorite words & phrases"} />
      {story.words.length === 0 ? (
        <EmptyNote>Repeated words from this chat are not stored on this Wrapped yet.</EmptyNote>
      ) : story.words.length < 4 ? (
        <ol className="fw-word-list">
          {story.words.map((word) => <li key={word.word}><strong>{word.word}</strong><span>{formatNumber(word.count)}</span></li>)}
        </ol>
      ) : (
        <div className="fw-cloud" aria-label="Most used words">
          {cloud.map((word) => (
            <span key={word.word} style={{ fontSize: `${14 + Math.round((word.count / max) * 26)}px` }}>{word.word}</span>
          ))}
        </div>
      )}
      <Floral />
    </section>
  );
}

function RhythmScreen({ story }: { story: StoryModel }) {
  return (
    <section>
      <ScreenHeading title="Our Rhythm" subtitle="Peak hours, early birds & night owls" />
      {!story.peakHourLabel ? (
        <EmptyNote>Message times are not available for this Wrapped.</EmptyNote>
      ) : (
        <>
          <article className="fw-clock-card">
            <svg className="fw-clock" viewBox="0 0 200 200" role="img" aria-label={`Peak hour ${story.peakHourLabel}`}>
              <circle cx="100" cy="100" r="78" fill="none" stroke="#f4c9d4" strokeWidth="12" />
              <circle cx="100" cy="100" r="78" fill="none" stroke="#96365f" strokeWidth="12" strokeDasharray="34 456" strokeLinecap="round" transform={`rotate(${((story.peakHour ?? 0) / 24) * 360 - 90} 100 100)`} />
              {Array.from({ length: 12 }, (_, index) => {
                const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
                const x1 = 100 + Math.cos(angle) * 90;
                const y1 = 100 + Math.sin(angle) * 90;
                const x2 = 100 + Math.cos(angle) * 100;
                const y2 = 100 + Math.sin(angle) * 100;
                return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e7b0c2" strokeWidth="2" />;
              })}
              <text x="100" y="94" textAnchor="middle" fill="#96365f" fontSize="13">Peak hour</text>
              <text x="100" y="118" textAnchor="middle" fill="#51213f" fontSize="22" fontWeight="700">{story.peakHourLabel}</text>
            </svg>
          </article>
          {(story.earlyBirds.length > 0 || story.nightOwls.length > 0) && (
            <div className="fw-rhythm-pair">
              {story.earlyBirds.length > 0 && (
                <article>
                  <h2>Early Birds</h2>
                  <p>6 AM – 10 AM</p>
                  <strong>{story.earlyBirds.join(', ')}</strong>
                </article>
              )}
              {story.nightOwls.length > 0 && (
                <article>
                  <h2>Night Owls</h2>
                  <p>10 PM – 2 AM</p>
                  <strong>{story.nightOwls.join(', ')}</strong>
                </article>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function RecordIcon({ kind }: { kind: RecordKey }) {
  const common = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (kind) {
    case 'day':
      return <svg {...common}><path d="M5 16l4-8 3 4 2-3 5 7" /></svg>;
    case 'session':
      return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M12 8v5l3 2" /></svg>;
    case 'streak':
      return <svg {...common}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4" /></svg>;
    case 'stretch':
      return <svg {...common}><path d="M5 8h14M5 12h10M5 16h12" /></svg>;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function RecordsScreen({ story }: { story: StoryModel }) {
  return (
    <section>
      <ScreenHeading title="Our Records" subtitle="Some special moments" />
      {story.records.length === 0 ? (
        <EmptyNote>This period does not have a standout day, session, or streak yet.</EmptyNote>
      ) : (
        <div className="fw-record-grid">
          {story.records.map((record) => (
            <article key={record.key} className="fw-record">
              <RecordIcon kind={record.key} />
              <strong>{record.value}</strong>
              <span>{record.label}</span>
              {record.note && <em>{record.note}</em>}
            </article>
          ))}
        </div>
      )}
      <Floral />
    </section>
  );
}

function MediaIcon({ kind }: { kind: MediaKey }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
  switch (kind) {
    case 'photo':
      return <svg {...common}><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.4" /></svg>;
    case 'video':
      return <svg {...common}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-2v8l-5-2z" /></svg>;
    case 'audio':
      return <svg {...common}><path d="M9 8v8M12 5v14M15 9v6M6 11v2M18 11v2" /></svg>;
    case 'file':
      return <svg {...common}><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /></svg>;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function MediaScreen({ story }: { story: StoryModel }) {
  return (
    <section>
      <ScreenHeading title="Media & Emoji Highlights" subtitle="What we shared the most" />
      {story.media.length === 0 ? (
        <EmptyNote>No photos, videos, audio, or files were saved with this chat.</EmptyNote>
      ) : (
        <div className="fw-media-row">
          {story.media.map((item) => (
            <article key={item.key}>
              <MediaIcon kind={item.key} />
              <span>{item.label}</span>
              <strong>{formatNumber(item.count)}</strong>
            </article>
          ))}
        </div>
      )}
      <h2 className="fw-subhead">Top Emojis</h2>
      {story.emojis.length === 0 ? (
        <EmptyNote>No emojis were counted in this chat.</EmptyNote>
      ) : (
        <ol className="fw-emoji-row">
          {story.emojis.map((item) => (
            <li key={item.emoji}>
              <span>{item.emoji}</span>
              {item.count !== null && <strong>{formatNumber(item.count)}</strong>}
            </li>
          ))}
        </ol>
      )}
      <Floral />
    </section>
  );
}

function StoryScreen({ story }: { story: StoryModel }) {
  const cards = [
    story.earliest ? { kicker: 'The Earliest', ...story.earliest } : null,
    story.latest ? { kicker: 'The Latest', ...story.latest } : null,
  ].filter((card): card is { kicker: string; text: string; speaker: string; date: string } => !!card);
  return (
    <section>
      <ScreenHeading title="The Story So Far" subtitle="A few moments, a lot of feelings" />
      {cards.length === 0 && story.summaries.length === 0 ? (
        <EmptyNote>This Wrapped does not have an earliest or latest line from the chat.</EmptyNote>
      ) : (
        <div className="fw-story-list">
          {cards.map((card) => (
            <article key={card.kicker} className="fw-story-card">
              <PersonAvatar name={card.speaker} size={42} />
              <div>
                <h2>{card.kicker}</h2>
                <p>{card.date}</p>
                <blockquote>&ldquo;{card.text}&rdquo;</blockquote>
                <cite>{card.speaker}</cite>
              </div>
            </article>
          ))}
          {cards.length === 0 && story.summaries.map((card) => (
            <article key={card.title} className="fw-story-card">
              <div>
                <h2>{card.title}</h2>
                <p>{card.text}</p>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="fw-chart-note">These lines are from this chat. They are not saved as new memories.</p>
      <Floral />
    </section>
  );
}

function TimelineScreen({ story }: { story: StoryModel }) {
  return (
    <section>
      <ScreenHeading title="Conversation Timeline" subtitle="Key moments from our chats" />
      {story.timeline.length === 0 ? (
        <EmptyNote>No dated moments are available for this Wrapped.</EmptyNote>
      ) : (
        <ol className="fw-timeline">
          {story.timeline.map((event) => (
            <li key={`${event.date}-${event.title}`}>
              <span className="fw-dot" aria-hidden="true" />
              <div>
                <time>{event.date}</time>
                <h2>{event.title}</h2>
                {event.detail && <p>{event.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="fw-chart-note">These are chat days, shown here only. Opening one does not create a memory.</p>
    </section>
  );
}

function ShareScreen({
  story,
  onDownload,
  onShare,
  onCreateAnother,
  downloadState,
  feedback,
}: {
  story: StoryModel;
  onDownload: () => void;
  onShare: () => void;
  onCreateAnother: () => void;
  downloadState: FamilyWrappedProps['downloadState'];
  feedback: string | null;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [artFailed, setArtFailed] = useState(false);
  return (
    <section>
      <ScreenHeading title="Share Your Wrapped" subtitle="Relive, share and keep the memories alive" />
      <article className="fw-share-card">
        {artFailed ? <Floral /> : <img src="/wrapped/family-portrait.jpg" alt="" onError={() => setArtFailed(true)} />}
        <h2>{story.title}</h2>
        {story.periodLabel && <p>{story.periodLabel}</p>}
      </article>
      <div className="fw-share-actions">
        <button type="button" className="fw-btn fw-btn-primary" onClick={onShare}>Share Wrapped</button>
        <div className="fw-share-row">
          <button type="button" className="fw-btn" onClick={onDownload} disabled={downloadState === 'downloading'}>
            {downloadState === 'downloading' ? 'Preparing...' : downloadState === 'done' ? 'Downloaded' : 'Download'}
          </button>
          <button type="button" className="fw-btn" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>More options</button>
        </div>
        {moreOpen && (
          <button type="button" className="fw-btn" onClick={onCreateAnother}>Create another Wrapped</button>
        )}
        {feedback && <p className="fw-feedback" role="status">{feedback}</p>}
      </div>
      <details className="fw-source">
        <summary>Where this comes from</summary>
        <ul>
          {story.sourceLines.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </details>
      <p className="fw-privacy">Private. Not all messages are included.</p>
    </section>
  );
}

function screenBody(id: ScreenId, story: StoryModel, props: FamilyWrappedProps, animate: boolean) {
  switch (id) {
    case 'cover':
      return <CoverScreen story={story} />;
    case 'stats':
      return <StatsScreen story={story} animate={animate} />;
    case 'activity':
      return <ActivityScreen story={story} />;
    case 'ranks':
      return <RanksScreen story={story} />;
    case 'awards':
      return <AwardsScreen story={story} />;
    case 'words':
      return <WordsScreen story={story} />;
    case 'rhythm':
      return <RhythmScreen story={story} />;
    case 'records':
      return <RecordsScreen story={story} />;
    case 'media':
      return <MediaScreen story={story} />;
    case 'story':
      return <StoryScreen story={story} />;
    case 'timeline':
      return <TimelineScreen story={story} />;
    case 'share':
      return (
        <ShareScreen
          story={story}
          onDownload={props.onDownload}
          onShare={props.onShare}
          onCreateAnother={props.onCreateAnother}
          downloadState={props.downloadState}
          feedback={props.feedback}
        />
      );
    default: {
      const unreachable: never = id;
      return unreachable;
    }
  }
}

const slideVariants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 56 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -56 }),
};

export function FamilyWrapped(props: FamilyWrappedProps) {
  const story = buildWrappedStory(props);
  const reduceMotion = useReducedMotion() === true;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const storageKey = `memoryos-wrapped-step:${props.wrappedId}`;

  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(storageKey));
      if (Number.isInteger(saved) && saved >= 0 && saved < SCREEN_IDS.length) setIndex(saved);
    } catch {
      setIndex(0);
    }
  }, [storageKey]);

  const seen = useRef(false);
  useEffect(() => {
    if (!seen.current) {
      seen.current = true;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [index, reduceMotion]);

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(SCREEN_IDS.length - 1, next));
    if (clamped === index) return;
    setDirection(clamped > index ? 1 : -1);
    setIndex(clamped);
    try {
      sessionStorage.setItem(storageKey, String(clamped));
    } catch {
      // The screen still changes if storage is blocked.
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.key === 'ArrowRight') go(index + 1);
      if (event.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, storageKey]);

  const screenId = SCREEN_IDS[index];
  const stepLabel = `${String(index + 1).padStart(2, '0')} / ${String(SCREEN_IDS.length).padStart(2, '0')}`;

  return (
    <div className="fw-page">
      <button type="button" className="fw-exit" onClick={props.onBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>
        All Wrappeds
      </button>
      <div
        ref={topRef}
        className="fw-phone"
        onTouchStart={(event) => {
          touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
        }}
        onTouchEnd={(event) => {
          if (!touch.current) return;
          const dx = event.changedTouches[0].clientX - touch.current.x;
          const dy = event.changedTouches[0].clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return;
          go(dx < 0 ? index + 1 : index - 1);
        }}
      >
        <BrandMark />
        <div className="fw-stage">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={screenId}
              className="fw-screen"
              custom={direction}
              variants={slideVariants}
              initial={reduceMotion ? false : 'enter'}
              animate="center"
              exit={reduceMotion ? undefined : 'exit'}
              transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="fw-body" aria-live="polite">
                <p className="fw-sr">{SCREEN_TITLES[screenId]}, {stepLabel}</p>
                {screenBody(screenId, story, props, !reduceMotion)}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <footer className="fw-nav">
          <div className="fw-progress" role="tablist" aria-label="Wrapped progress">
            {SCREEN_IDS.map((id, step) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={step === index}
                aria-label={`${SCREEN_TITLES[id]}, screen ${step + 1}`}
                className={step === index ? 'is-active' : ''}
                onClick={() => go(step)}
              />
            ))}
          </div>
          <div className="fw-nav-row">
            <button type="button" className="fw-btn" onClick={() => go(index - 1)} disabled={index === 0}>Previous</button>
            <span>{stepLabel}</span>
            <button type="button" className="fw-btn fw-btn-primary" onClick={() => go(index + 1)} disabled={index === SCREEN_IDS.length - 1}>
              {index === 0 ? 'Start' : 'Next'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
