'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { apiClient, type ApiError, type Memory, type MemoryEvidenceSummary } from '@memoryos/api-client';
import { isImportedMemory, memoryConfidenceLabel } from '@/lib/memoryExperience';
import { EVIDENCE_COPY } from './evidenceCopy';
import { MemoryDetailHeader } from './MemoryDetailHeader';
import { MemoryFlowGate, useMemoryFlow } from './MemoryFlow';
import { MessageBubbles } from './MessageBubbles';

function confidenceRank(label: string | null | undefined): 'high' | 'medium' | 'review' | 'unknown' {
  switch (label) {
    case 'High confidence':
      return 'high';
    case 'Medium confidence':
      return 'medium';
    case 'Needs review':
      return 'review';
    default:
      return 'unknown';
  }
}

function healthStatus(rank: ReturnType<typeof confidenceRank>): string {
  switch (rank) {
    case 'high':
      return 'High confidence';
    case 'medium':
      return 'Medium confidence';
    case 'review':
      return 'Needs review';
    case 'unknown':
      return 'Not available';
    default: {
      const unreachable: never = rank;
      return unreachable;
    }
  }
}

function sourceDates(range: MemoryEvidenceSummary['sourceDateRange']): { start: string; end: string | null } | null {
  if (!range?.start) return null;
  const start = new Date(range.start);
  if (Number.isNaN(start.getTime())) return null;
  const format = (value: Date) => value.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const startLabel = format(start);
  const end = range.end ? new Date(range.end) : null;
  if (!end || Number.isNaN(end.getTime()) || format(end) === startLabel) return { start: startLabel, end: null };
  return { start: startLabel, end: format(end) };
}

export function EvidenceScreen() {
  const { id, memory, loading, error, refetch, back } = useMemoryFlow();
  return (
    <MemoryFlowGate title={EVIDENCE_COPY.detailTitle} loading={loading} error={error} memory={memory} onBack={back} onRetry={refetch}>
      {(item) => <EvidenceBody memory={item} memoryId={id} onBack={back} />}
    </MemoryFlowGate>
  );
}

function EvidenceBody({ memory, memoryId, onBack }: { memory: Memory; memoryId: string; onBack: () => void }) {
  const imported = isImportedMemory(memory);
  const [summary, setSummary] = useState<MemoryEvidenceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [whyOpen, setWhyOpen] = useState(true);
  const [messagesOpen, setMessagesOpen] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiClient.getMemoryEvidence(memoryId).then((result) => {
      if (!cancelled) setSummary(result);
    }).catch((err: ApiError) => {
      if (!cancelled) setError(err);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [memoryId, reloadKey]);

  const messageCount = summary?.messageCount ?? 0;
  const mediaCount = summary?.mediaCount ?? 0;
  const confidence = summary?.confidenceLabel || memoryConfidenceLabel(memory);
  const rank = confidenceRank(confidence);
  const status = loading && !summary ? '…' : healthStatus(rank);
  const source = summary?.source === 'WhatsApp' || imported ? 'WhatsApp' : 'Added by you';
  const dates = summary ? sourceDates(summary.sourceDateRange) : null;
  const restricted = error?.status === 403;
  const messages = summary?.keyMessages || [];
  const linked = (summary?.reasons || []).filter((line) => line !== summary?.whyItMatters);

  return (
    <div className="memory-detail-page mdx mdx-flow">
      <MemoryDetailHeader onBack={onBack} title={EVIDENCE_COPY.detailTitle} />
      <section className="mdx-card mdx-health" aria-label="Evidence health">
        <div className="mdx-health-head">
          <h2 className="mdx-health-title">
            <ShieldIcon />
            Evidence Health
          </h2>
          <span className={`mdx-health-badge mdx-health-badge-${rank}`}>
            <BadgeMark rank={rank} />
            {status}
          </span>
        </div>
        <div className="mdx-health-stats">
          <div className="mdx-health-stat">
            <span className={`mdx-health-icon${source === 'WhatsApp' ? ' mdx-health-icon-wa' : ''}`} aria-hidden="true">
              {source === 'WhatsApp' ? <WhatsAppIcon /> : <ManualIcon />}
            </span>
            <span className="mdx-health-label">Source</span>
            <span className="mdx-health-value">{source}</span>
          </div>
          <div className="mdx-health-stat">
            <span className="mdx-health-icon" aria-hidden="true"><MessagesIcon /></span>
            <span className="mdx-health-label">Linked messages</span>
            <span className="mdx-health-value">{summary ? messageCount : '…'}</span>
          </div>
          <div className="mdx-health-stat">
            <span className="mdx-health-icon" aria-hidden="true"><MediaIcon /></span>
            <span className="mdx-health-label">Media files</span>
            <span className="mdx-health-value">{summary ? mediaCount : '…'}</span>
          </div>
          <div className="mdx-health-stat">
            <span className="mdx-health-icon" aria-hidden="true"><ConfidenceIcon /></span>
            <span className="mdx-health-label">Confidence</span>
            <span className="mdx-health-value">{status}</span>
          </div>
        </div>
        {dates && (
          <div className="mdx-health-range">
            <span className="mdx-health-range-icon" aria-hidden="true"><CalendarIcon /></span>
            <span className="mdx-health-range-copy">
              <span className="mdx-health-range-label">Source date range</span>
              <span className="mdx-health-range-dates">
                <span>{dates.start}</span>
                {dates.end && (
                  <>
                    <span className="mdx-health-range-dash" aria-hidden="true">–</span>
                    <span>{dates.end}</span>
                  </>
                )}
              </span>
            </span>
          </div>
        )}
      </section>
      {summary && !summary.completeConversation && (
        <p className="mdx-sheet-note">{EVIDENCE_COPY.conversationNote}</p>
      )}

      <section className="mdx-card mdx-why">
        <button
          type="button"
          className="mdx-why-head"
          aria-expanded={whyOpen}
          onClick={() => setWhyOpen((open) => !open)}
        >
          <span className="mdx-why-title">
            <SparkIcon />
            Why this memory exists
          </span>
          <HeaderChevron open={whyOpen} />
        </button>
        {whyOpen && (
          <div className="mdx-why-rows">
            <WhyRow icon={<ShieldIcon />} title="Confidence">
              {confidenceSentence(rank)}
            </WhyRow>
            <WhyRow icon={<BulbIcon />} title="Why MemoryOS created this memory">
              {loading && !summary
                ? 'Loading the stored reason.'
                : summary?.whyItMatters || 'No stored AI reading is available for this memory.'}
            </WhyRow>
            <WhyRow icon={<LinkIcon />} title="What is linked">
              {!loading && linked.length > 0
                ? linked.join('\n')
                : !loading
                  ? 'No linked signals are stored for this memory.'
                  : 'Loading linked signals.'}
            </WhyRow>
          </div>
        )}
      </section>

      <section className="mdx-card mdx-key">
        <button
          type="button"
          className="mdx-key-head"
          aria-expanded={messagesOpen}
          onClick={() => setMessagesOpen((open) => !open)}
        >
          <span className="mdx-key-title">
            <ChatIcon />
            Key messages
          </span>
          <span className="mdx-key-side">
            {summary && (
              <span className="mdx-key-count">
                {messageCount} {messageCount === 1 ? 'message' : 'messages'} · {mediaCount} media
              </span>
            )}
            <HeaderChevron open={messagesOpen} />
          </span>
        </button>
        {messagesOpen && (
          <div className="mdx-key-body">
            {loading && !summary && (
              <div aria-busy="true">
                <div className="skeleton mdx-skel-line" />
                <div className="skeleton mdx-skel-line mdx-skel-short" />
              </div>
            )}
            {restricted && <p className="mdx-restricted">{EVIDENCE_COPY.private}</p>}
            {!restricted && error && (
              <p className="mdx-source-line">
                Evidence could not be loaded.{' '}
                <button type="button" className="mdx-link-btn" onClick={() => setReloadKey((value) => value + 1)}>Retry</button>
              </p>
            )}
            {!loading && !restricted && !error && messages.length === 0 && (
              <p className="mdx-source-line">{EVIDENCE_COPY.empty}</p>
            )}
            {messages.length > 0 && <MessageBubbles messages={messages} layout="thread" />}
            <p className="mdx-key-note">Only the messages used in this memory are shown here.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function confidenceSentence(rank: ReturnType<typeof confidenceRank>): string {
  switch (rank) {
    case 'high':
      return 'This memory is marked high confidence.';
    case 'medium':
      return 'This memory is marked medium confidence.';
    case 'review':
      return 'This memory needs review.';
    case 'unknown':
      return 'Confidence is unavailable for this memory.';
    default: {
      const unreachable: never = rank;
      return unreachable;
    }
  }
}

function WhyRow({ icon, title, children }: { icon: ReactNode; title: string; children: string }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mdx-why-row">
      <span className="mdx-why-icon" aria-hidden="true">{icon}</span>
      <div className="mdx-why-copy">
        <h3>{title}</h3>
        {open && children.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}
      </div>
      <button
        type="button"
        className="mdx-why-toggle"
        aria-expanded={open}
        aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
        onClick={() => setOpen((value) => !value)}
      >
        <RowChevron open={open} />
      </button>
    </div>
  );
}

function HeaderChevron({ open }: { open: boolean }) {
  return (
    <svg className={open ? 'mdx-why-head-chevron' : 'mdx-why-head-chevron mdx-why-head-closed'} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 15l6-6 6 6" />
    </svg>
  );
}

function RowChevron({ open }: { open: boolean }) {
  return (
    <svg className={open ? 'mdx-why-chevron' : 'mdx-why-chevron mdx-why-chevron-closed'} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 16.5 4 20l3.8-1.2A8 8 0 1 0 6 16.5z" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3l1.4 4.6L18 9l-4.6 1.4L12 15l-1.4-4.6L6 9l4.6-1.4L12 3z" />
    </svg>
  );
}

function BulbIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M8 14a5 5 0 1 1 8 0c-.6.7-1 1.5-1 2.4V17H9v-.6c0-.9-.4-1.7-1-2.4z" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
      <path d="M14 11a5 5 0 0 0-7.1-.1l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1" />
    </svg>
  );
}

function BadgeMark({ rank }: { rank: ReturnType<typeof confidenceRank> }) {
  switch (rank) {
    case 'high':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M8.5 12.2l2.2 2.2 4.8-5" />
        </svg>
      );
    case 'medium':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v4l2.5 1.5" />
        </svg>
      );
    case 'review':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v5" />
          <circle cx="12" cy="16" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'unknown':
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M8 12h8" />
        </svg>
      );
    default: {
      const unreachable: never = rank;
      return unreachable;
    }
  }
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2A8.7 8.7 0 0 0 4.6 16.3L3.4 20.6l4.4-1.1A8.7 8.7 0 1 0 12 3.2zm4.7 12.3c-.2.6-1.2 1.1-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.8-.2-1.4-.5-2.4-1-4-3.5-4.1-3.7-.1-.2-1-1.3-1-2.5s.6-1.8.9-2c.2-.2.5-.3.7-.3h.5c.2 0 .4 0 .6.5.2.6.7 2 .8 2.1.1.2.1.3 0 .5-.1.2-.2.3-.3.5l-.2.3c-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.6 1 1.8 1.1.2.1.4.1.5-.1.1-.2.6-.7.8-.9.2-.2.3-.2.6-.1.2.1 1.5.7 1.8.8.2.1.4.2.4.3.1.2.1.8-.1 1.4z" />
    </svg>
  );
}

function ManualIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 19c.8-3.2 3.2-5 7-5s6.2 1.8 7 5" />
    </svg>
  );
}

function MessagesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 16.5 4 20l3.8-1.2A8 8 0 1 0 6 16.5z" />
    </svg>
  );
}

function MediaIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.4" />
      <path d="M7 16l3.2-3.2a1 1 0 0 1 1.4 0L16 17" />
    </svg>
  );
}

function ConfidenceIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="13" r="7" />
      <path d="M12 13V9" />
      <path d="M9 4h6" />
    </svg>
  );
}
