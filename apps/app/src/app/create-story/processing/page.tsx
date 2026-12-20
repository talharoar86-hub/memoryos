'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useImportStatus, useImport } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { EmptyState } from '@/components/EmptyState';
import { apiClient } from '@memoryos/api-client';

export const dynamic = 'force-dynamic';

const PROCESSING_STAGES: ReadonlySet<string> = new Set([
  'QUEUED', 'PARSING', 'CHUNKING', 'ANALYZING', 'MERGING', 'SCORING', 'CANDIDATES_READY',
]);

interface StageDef {
  key: 'QUEUED' | 'PARSING' | 'CHUNKING' | 'ANALYZING' | 'MERGING';
  label: string;
  sub: string;
  statusText: string;
  groupStatusText: string;
}

const STAGES: StageDef[] = [
  { key: 'QUEUED', label: 'Preparing your chat', sub: 'Upload received', statusText: 'Getting everything ready…', groupStatusText: 'Preparing your conversation…' },
  { key: 'PARSING', label: 'Reading your conversation', sub: 'Parsing messages', statusText: 'Reading your conversation…', groupStatusText: 'Understanding your conversation…' },
  { key: 'CHUNKING', label: 'Organizing the conversation', sub: 'Building conversation windows', statusText: 'Organizing the conversation…', groupStatusText: 'Organizing the conversation…' },
  { key: 'ANALYZING', label: 'Finding meaningful moments', sub: 'Reading each window', statusText: 'Finding meaningful moments…', groupStatusText: 'Finding meaningful moments across the group.' },
  { key: 'MERGING', label: 'Bringing the moments together', sub: 'Merging and ranking', statusText: 'Bringing the moments together…', groupStatusText: 'Bringing the moments together…' },
];

const MICROCOPY = [
  'Looking through the moments that stand out.',
  'Finding meaningful conversations.',
  'Keeping the context of your story.',
  'Looking for moments worth remembering.',
];

const GROUP_MICROCOPY = [
  'Looking through the moments that stand out.',
  'Finding meaningful conversations across the group.',
  'Keeping the context of your shared story.',
  'Looking for moments worth remembering.',
];

const STUCK_SOFT_MS = 90000;
const STUCK_LONG_MS = 180000;
const NAV_DELAY_MS = 1100;
const STAGE_TRANSITION_MS = 500;

function cls(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(' ');
}

function isProcessingStage(status: string | undefined): boolean {
  return !!status && PROCESSING_STAGES.has(status);
}

function mapApiError(error: { status?: number; code?: string; message?: string }) {
  if (
    error?.status === 503 ||
    error?.code === 'DATABASE_UNAVAILABLE' ||
    error?.code === 'CONNECT_TIMEOUT' ||
    /CONNECT_TIMEOUT|database is taking too long/i.test(error?.message || '')
  ) {
    return {
      title: 'Database is busy',
      message: 'The database is taking too long to respond. Please try again in a moment.',
    };
  }
  switch (error?.status) {
    case 401:
      return { title: 'Authentication required', message: 'Please sign in to continue.' };
    case 403:
      return { title: 'Access denied', message: "You don't have access to this conversation." };
    case 404:
      return { title: 'Import not found', message: 'The conversation you’re looking for could not be found.' };
    case 422:
      return { title: 'Invalid chat/upload', message: 'This upload is not in a supported format. Try a TXT or ZIP export.' };
    case 500:
      return { title: 'Processing failed', message: 'Something went wrong while checking your conversation.' };
    default:
      return { title: 'Something went wrong', message: error?.message || "We couldn't load your conversation right now." };
  }
}

function normalizeProcessingStatus(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  if (raw === 'SCORING' || raw === 'CANDIDATES_READY') return 'MERGING';
  return raw;
}

function getStageState(stageKey: string, rawStatus: string | undefined): 'upcoming' | 'active' | 'completed' | 'failed' {
  if (rawStatus === 'COMPLETED' || rawStatus === 'CANDIDATES_READY') return 'completed';
  if (rawStatus === 'FAILED') return 'failed';
  const activeKey = normalizeProcessingStatus(rawStatus);
  if (!isProcessingStage(rawStatus)) return 'upcoming';
  const curIdx = STAGES.findIndex((s) => s.key === activeKey);
  const thisIdx = STAGES.findIndex((s) => s.key === stageKey);
  if (thisIdx < curIdx) return 'completed';
  if (thisIdx === curIdx) return 'active';
  return 'upcoming';
}

function ProcessingPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const importId = searchParams.get('importId') || '';

  const { data: status, error, refetch } = useImportStatus(importId, importId ? 2000 : 0);
  const { data: importMeta } = useImport(importId);

  const [mounted, setMounted] = useState(false);
  const [completedStageKey, setCompletedStageKey] = useState<string | null>(null);
  const [newActiveStageKey, setNewActiveStageKey] = useState<string | null>(null);
  const [successReached, setSuccessReached] = useState(false);
  const [rotatingIdx, setRotatingIdx] = useState(0);
  const [fadeMicrocopy, setFadeMicrocopy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [stuckNotice, setStuckNotice] = useState<'idle' | 'soft' | 'long' | null>(null);

  const prevStage = useRef<string | null>(null);
  const animTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedNavStarted = useRef(false);
  const stuckSince = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    if (!importId) {
      router.replace('/create-story');
    }
  }, [importId, router]);

  const rawStatus: string | undefined = status?.status;
  const isProcessingCurrent = isProcessingStage(rawStatus);
  const failed = rawStatus === 'FAILED';
  const partial = rawStatus === 'PARTIAL';
  const completed = rawStatus === 'COMPLETED' || rawStatus === 'CANDIDATES_READY';

  const messageCount =
    typeof status?.messageCount === 'number' && status.messageCount > 0 ? status.messageCount : null;
  const participantCount =
    typeof status?.participantCount === 'number' && status.participantCount > 0 ? status.participantCount : null;
  const isGroup = participantCount !== null && participantCount >= 3;

  const clearAnimTimer = useCallback(() => {
    if (animTimer.current) {
      clearTimeout(animTimer.current);
      animTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (!rawStatus) return;
    const prev = prevStage.current;

    if (prev === null) {
      prevStage.current = rawStatus;
      return;
    }
    if (prev === rawStatus) {
      return;
    }

    if (isProcessingStage(prev) && isProcessingStage(rawStatus)) {
      setCompletedStageKey(prev);
      setNewActiveStageKey(rawStatus);
      clearAnimTimer();
      animTimer.current = setTimeout(() => {
        setCompletedStageKey(null);
        setNewActiveStageKey(null);
        animTimer.current = null;
      }, STAGE_TRANSITION_MS);
    } else if ((rawStatus === 'COMPLETED' || rawStatus === 'CANDIDATES_READY') && !completedNavStarted.current && importId) {
      completedNavStarted.current = true;
      setSuccessReached(true);
      setCompletedStageKey('MERGING');
      clearAnimTimer();
      animTimer.current = setTimeout(() => {
        router.replace(`/create-story/participants?importId=${importId}`);
      }, NAV_DELAY_MS);
    } else if (rawStatus === 'FAILED') {
      setSuccessReached(false);
      setCompletedStageKey(null);
      setNewActiveStageKey(null);
      clearAnimTimer();
    }

    prevStage.current = rawStatus;
    return () => clearAnimTimer();
  }, [rawStatus, importId, router, clearAnimTimer]);

  useEffect(() => {
    if (!isProcessingCurrent) {
      stuckSince.current = null;
      setStuckNotice(null);
      return;
    }
    stuckSince.current = Date.now();
    setStuckNotice('idle');
    const interval = setInterval(() => {
      if (!stuckSince.current) return;
      const elapsed = Date.now() - stuckSince.current;
      if (elapsed > STUCK_LONG_MS) setStuckNotice('long');
      else if (elapsed > STUCK_SOFT_MS) setStuckNotice('soft');
    }, 5000);
    return () => clearInterval(interval);
  }, [rawStatus, isProcessingCurrent]);

  const messages = isGroup ? GROUP_MICROCOPY : MICROCOPY;
  useEffect(() => {
    if (!isProcessingCurrent) return;
    setRotatingIdx(0);
    setFadeMicrocopy(false);
    const interval = setInterval(() => {
      setFadeMicrocopy(true);
      const swap = setTimeout(() => {
        setRotatingIdx((i) => (i + 1) % messages.length);
        setFadeMicrocopy(false);
      }, 400);
      return () => clearTimeout(swap);
    }, 5000);
    return () => clearInterval(interval);
  }, [isProcessingCurrent, messages]);

  const activeStage = STAGES.find((s) => s.key === normalizeProcessingStatus(rawStatus)) || STAGES[0];
  const statusText = isGroup ? activeStage.groupStatusText : activeStage.statusText;

  const liveText = failed
    ? "Processing failed. We couldn't process your chat."
    : partial
    ? 'Some parts of this conversation could not be analyzed.'
    : completed
    ? 'Processing complete. Your chat is ready.'
    : `${activeStage.label}. ${statusText}`;

  if (!mounted || !importId) {
    return (
      <div className="processing-page" role="status" aria-label="Loading">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (error && !status) {
    const mapped = mapApiError(error);
    return (
      <div className="processing-page">
        <div className="processing-content">
          <EmptyState
            icon={<FailedIllustration />}
            title={mapped.title}
            description={mapped.message}
            actionLabel="Try Again"
            onAction={() => refetch()}
            secondaryActionLabel="Upload Another Chat"
            onSecondaryAction={() => router.push('/create-story')}
          />
        </div>
      </div>
    );
  }

  if (failed) {
    return (
      <div className="processing-page">
        <div className="processing-content">
          <EmptyState
            icon={<FailedIllustration />}
            title="We couldn't process your chat."
            description={status?.errorMessage || 'Something went wrong while processing your conversation.'}
            actionLabel="Try Again"
            onAction={() => router.push('/create-story')}
            secondaryActionLabel="Upload Another Chat"
            onSecondaryAction={() => router.push('/create-story')}
          />
        </div>
      </div>
    );
  }

  const fileName = importMeta?.originalFilename || '';
  const fileType: string = importMeta?.fileType || '';
  const platformLabel = fileType === 'ZIP' ? 'ZIP upload' : 'WhatsApp conversation';

  const renderTimeline = () => {
    return (
      <nav
        className={cls('processing-timeline', completed && 'processing-timeline--success')}
        aria-label={completed ? 'Processing complete' : 'Processing status'}
        aria-orientation="vertical"
        role="list"
      >
        {STAGES.map((stage, i) => {
          const stageState = getStageState(stage.key, rawStatus);
          const justCompleted = completedStageKey === stage.key;
          const justActivated = newActiveStageKey === stage.key;
          const isActive = stageState === 'active';

          const nodeSlotClasses = cls(
            'processing-timeline__node-slot',
            'processing-timeline__node-slot--' + stageState,
          );
          const nodeClasses = cls(
            'processing-timeline__node',
            'processing-timeline__node--' + stageState,
            justCompleted && 'processing-timeline__node--pop-check',
            justActivated && 'processing-timeline__node--fade-in'
          );
          const rowClasses = cls(
            'processing-timeline__row',
            'processing-timeline__row--' + stageState,
          );

          return (
            <div key={stage.key} className={rowClasses} role="listitem">
              {/* node-slot: draws the vertical connecting line via ::before */}
              <div className={nodeSlotClasses}>
                <div className={nodeClasses} aria-hidden={stageState === 'upcoming'}>
                  {stageState === 'completed' ? (
                    <CheckIcon />
                  ) : stageState === 'failed' ? (
                    <FailedDotIcon />
                  ) : (
                    <div className="processing-timeline__dot" />
                  )}
                </div>
              </div>

              {/* content: label + sub + shimmer (shimmer lives here so it never clips dot glow) */}
              <div className="processing-timeline__content">
                <div className="processing-timeline__label">{stage.label}</div>
                <div className="processing-timeline__sub">{stage.sub}</div>
                {isActive && <div className="processing-timeline__shimmer" aria-hidden="true" />}
              </div>
            </div>
          );
        })}
      </nav>
    );
  };

  const showStuckNotice = stuckNotice === 'soft' || stuckNotice === 'long';

  return (
    <div className="processing-page">
      <div className="processing-content">
        <header className="processing-hero">
          <MemoryOsMark processing={isProcessingCurrent} success={successReached} />
        </header>

        <h1 className={cls('processing-title processing-title--animated', completed && 'processing-title--success')}>
          {failed
            ? "We couldn't process your chat."
            : partial
            ? "Some parts of this conversation couldn't be analyzed."
            : completed
            ? 'Your moments are ready'
            : activeStage.label}
          <span className="visually-hidden" aria-live={failed ? 'assertive' : 'polite'} aria-atomic="true">
            {liveText}
          </span>
        </h1>

        <p className="processing-subtitle">
          {partial
            ? (status?.errorMessage || 'You can retry the failed parts, or continue with the moments we found.')
            : completed
            ? 'Your conversation has been processed. Taking you to confirm names…'
            : 'This usually takes a minute or two. You can safely leave this page.'}
        </p>

        {fileName && <UploadSourceCard fileName={fileName} platform={platformLabel} fileType={fileType} />}

        {renderTimeline()}

        {partial && (
          <div className="processing-partial-actions">
            <button
              className="btn btn-primary"
              disabled={retrying}
              onClick={async () => {
                if (!importId) return;
                setRetrying(true);
                try {
                  await apiClient.retryImportAnalysis(importId);
                  refetch();
                } catch {
                  setRetrying(false);
                }
              }}
            >
              {retrying ? 'Retrying…' : 'Retry Failed Parts'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => router.replace(`/create-story/participants?importId=${importId}`)}
            >
              Continue with what we found
            </button>
          </div>
        )}

        {!completed && !failed && !partial && (
          <p className="processing-status" aria-live="polite" aria-atomic="true">
            {statusText}
          </p>
        )}

        <div className="processing-microcopy-wrapper">
          {showStuckNotice && (
            <p className="processing-stuck" aria-live="polite">
              {stuckNotice === 'long'
                ? "We're still working on your conversation."
                : 'Taking a little longer than expected…'}
            </p>
          )}
          {!showStuckNotice && isProcessingCurrent && (
            <p className={cls('processing-microcopy', fadeMicrocopy && 'processing-microcopy--fade')}>
              {messages[rotatingIdx]}
            </p>
          )}
        </div>

        {(messageCount || participantCount) && (
          <div className="processing-metadata" aria-label="Import details">
            {messageCount != null && <span className="processing-metadata__item">Messages found: {messageCount}</span>}
            {participantCount != null && <span className="processing-metadata__item">Participants: {participantCount}</span>}
            {isGroup && <span className="processing-metadata__item processing-metadata__item--group">Group conversation</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProcessingPage() {
  return (
    <Suspense fallback={
      <div className="processing-page">
        <LoadingState variant="full" />
      </div>
    }>
      <ProcessingPageInner />
    </Suspense>
  );
}

function MemoryOsMark({ processing, success }: { processing: boolean; success: boolean }) {
  return (
    <div className={cls('memoryos-mark', processing && 'memoryos-mark--processing', success && 'memoryos-mark--success')} aria-hidden="true">
      <div className="memoryos-mark__glow" />
      <div className="memoryos-mark__outer" />
      <div className="memoryos-mark__mid" />
      <div className="memoryos-mark__core">
        {success && (
          <span className="memoryos-mark__check">
            <CheckIcon className="memoryos-mark__check-icon" />
          </span>
        )}
      </div>
      {processing && <FloatingParticles />}
      {success && <ProcessingSuccessBurst />}
    </div>
  );
}

function FloatingParticles() {
  const particles = [
    { top: '14%', left: '22%', size: 3.5, delay: 0, dur: 4.2 },
    { top: '78%', left: '16%', size: 3, delay: 0.4, dur: 5 },
    { top: '24%', left: '80%', size: 2.5, delay: 0.8, dur: 4.6 },
    { top: '60%', left: '82%', size: 2.8, delay: 1.2, dur: 5.4 },
    { top: '48%', left: '10%', size: 2.2, delay: 1.6, dur: 4.8 },
    { top: '50%', left: '50%', size: 2, delay: 2.0, dur: 4.4, behind: true },
  ];
  return (
    <div className="memoryos-particles" aria-hidden="true">
      {particles.map((p, i) => (
        <i
          key={i}
          className={cls('memoryos-particle', p.behind && 'memoryos-particle--behind')}
          style={{
            top: p.top,
            left: p.left,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
          }}
        />
      ))}
    </div>
  );
}

function ProcessingSuccessBurst() {
  return (
    <div className="memoryos-success-burst" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i
          key={i}
          className="memoryos-success-spark"
          style={{
            animationDelay: `${i * 0.08}s`,
            transform: `rotate(${i * 90}deg) translate(0, -18px)`,
          }}
        />
      ))}
    </div>
  );
}

function UploadSourceCard({ fileName, platform, fileType }: { fileName: string; platform: string; fileType: string }) {
  return (
    <div className="processing-upload-card">
      <span className="processing-upload-card__icon">{fileType === 'ZIP' ? <ArchiveIcon /> : <DocumentIcon />}</span>
      <span className="processing-upload-card__platform">{platform}</span>
      <span className="processing-upload-card__filename" title={fileName}>
        {fileName}
      </span>
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cls('icon-check', className)}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M5 12.5l5 5 9-9" strokeWidth="2.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FailedDotIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <line x1="2.5" y1="2.5" x2="7.5" y2="7.5" stroke="#C0392B" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="7.5" y1="2.5" x2="2.5" y2="7.5" stroke="#C0392B" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function FailedIllustration() {
  return (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="60" r="50" stroke="#E4E2DD" strokeWidth="2" />
      <circle cx="60" cy="60" r="20" stroke="#C0392B" strokeWidth="3" fill="none" />
      <line x1="52" y1="52" x2="68" y2="68" stroke="#C0392B" strokeWidth="3" strokeLinecap="round" />
      <line x1="68" y1="52" x2="52" y2="68" stroke="#C0392B" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function DocumentIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="14 2 14 8 20 8" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="7" width="18" height="13" rx="2" ry="2" stroke="#3B1F38" strokeWidth="2" />
      <path d="M8 7V3h8v4" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="3" y1="11" x2="21" y2="11" stroke="#E89AAE" strokeWidth="2" strokeDasharray="4 4" />
    </svg>
  );
}
