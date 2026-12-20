'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import { useImport, useImportParticipants, useUpdateParticipant, useRefreshImportNames } from '@/hooks/useData';
import { useRelationship } from '@/contexts/RelationshipContext';
import { ChatParticipant } from '@memoryos/api-client';
import { ParticipantIdentityCard } from '@/components/ParticipantIdentityCard';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export const dynamic = 'force-dynamic';

type FocusMode = 'everyone' | 'selected';
type ConfirmState = 'LOADING' | 'READY' | 'ERROR';

function ParticipantsPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const importId = searchParams.get('importId') || '';
  const { relationship } = useRelationship();

  const { data: importData, loading: importLoading, error: importError, refetch: refetchImport } = useImport(
    importId,
    importId ? 3000 : 0
  );

  const { data: participantsData, loading: participantsLoading, error: participantsError, refetch: refetchParticipants } =
    useImportParticipants(importId, importId ? 3000 : 0);

  const { update: patchParticipant } = useUpdateParticipant();
  const { refresh: refreshNames } = useRefreshImportNames();

  const [mounted, setMounted] = useState(false);
  const [state, setState] = useState<ConfirmState>('LOADING');
  const [participants, setParticipants] = useState<ChatParticipant[]>([]);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const relationshipId = importData?.relationshipId || relationship?.id || '';

  const isTwoPerson = participants.length === 2;
  const isGroup = participants.length >= 3;
  const focusMode: FocusMode = participants.length >= 3 ? computeFocusMode(participants) : 'everyone';

  useEffect(() => {
    if (participantsData?.data) {
      setParticipants(participantsData.data);
    }
  }, [participantsData?.data]);

  useEffect(() => {
    if (importData?.status === 'FAILED') {
      setState('ERROR');
      setErrorMsg(importData.errorMessage || 'Your chat could not be processed.');
    } else if (participantsLoaded(participants, importLoading, participantsLoading)) {
      if (participantsError) {
        setState('ERROR');
        setErrorMsg(mapFetchError(participantsError));
      } else if (participants.length === 0) {
        setState('READY');
        setErrorMsg(null);
      } else {
        setState('READY');
        setErrorMsg(null);
      }
    }
  }, [
    importData?.status,
    importData?.errorMessage,
    participants,
    importLoading,
    participantsLoading,
    participantsError,
  ]);

  const totalMessages = importData?.messageCount ?? 0;
  const createdAt = importData?.createdAt ? new Date(importData.createdAt) : null;
  const fileName = importData?.originalFilename || 'your chat';

  const onRename = useCallback(
    async (participant: ChatParticipant, newName: string) => {
      setRenamingId(participant.id);
      try {
        const updated = await patchParticipant(importId, participant.id, { displayName: newName });
        if (updated) {
          setParticipants((prev) =>
            prev.map((p) => (p.id === participant.id ? { ...p, displayName: updated.displayName } : p))
          );
          await refreshNames(importId);
          refetchParticipants();
        } else {
          setErrorMsg('Could not save the name. Please try again.');
        }
      } catch {
        setErrorMsg('Could not save the name. Please try again.');
      } finally {
        setRenamingId(null);
      }
    },
    [importId, patchParticipant, refreshNames, refetchParticipants]
  );

  const markCurrentUser = useCallback(
    async (participant: ChatParticipant) => {
      setSaving(true);
      try {
        const updated = await patchParticipant(importId, participant.id, { isCurrentUser: true });
        if (updated) {
          setParticipants((prev) =>
            prev.map((p) => ({
              ...p,
              isCurrentUser: p.id === participant.id ? true : false,
            }))
          );
        }
      } catch (err: any) {
        setErrorMsg(mapMutationError(err));
      } finally {
        setSaving(false);
      }
    },
    [importId, patchParticipant]
  );

  const toggleSelected = useCallback(
    async (participant: ChatParticipant) => {
      setSaving(true);
      try {
        const updated = await patchParticipant(importId, participant.id, { isSelected: !participant.isSelected });
        if (updated) {
          setParticipants((prev) =>
            prev.map((p) => (p.id === participant.id ? { ...p, isSelected: updated.isSelected } : p))
          );
        }
      } catch (err: any) {
        setErrorMsg(mapMutationError(err));
      } finally {
        setSaving(false);
      }
    },
    [importId, patchParticipant]
  );

  const setFocusMode = useCallback(
    async (mode: FocusMode) => {
      if (mode === 'everyone') {
        setSaving(true);
        try {
          await Promise.all(
            participants
              .filter((p) => !p.isSelected)
              .map((p) => patchParticipant(importId, p.id, { isSelected: true }))
          );
          setParticipants((prev) => prev.map((p) => ({ ...p, isSelected: true })));
          refetchParticipants();
        } catch (err: any) {
          setErrorMsg(mapMutationError(err));
        } finally {
          setSaving(false);
        }
      }
    },
    [importId, patchParticipant, participants, refetchParticipants]
  );

  const handleContinue = useCallback(() => {
    const params = new URLSearchParams();
    params.set('importId', importId);
    if (relationshipId) params.set('relationshipId', relationshipId);
    router.push(`/memories/review?${params.toString()}`);
  }, [router, importId, relationshipId]);

  const handleBack = useCallback(() => {
    router.push(`/create-story/processing?importId=${importId}`);
  }, [router, importId]);

  const handleRetry = useCallback(() => {
    refetchImport();
    refetchParticipants();
    setState('LOADING');
    setErrorMsg(null);
  }, [refetchImport, refetchParticipants]);

  const handleUploadAnother = useCallback(() => {
    router.push('/create-story');
  }, [router]);

  if (!mounted || !importId) {
    return (
      <div className="confirm-participants-page">
        <LoadingState variant="full" />
      </div>
    );
  }

  if (state === 'LOADING' && !importError && !participantsError) {
    return (
      <div className="confirm-participants-page">
        <div className="confirm-participants-skeleton">
          <div className="skeleton skeleton-line skeleton-line-short" style={{ width: 180, height: 24 }} />
          <div className="skeleton skeleton-line" style={{ width: 260, marginTop: 12, height: 18 }} />
          <div className="skeleton skeleton-block" style={{ height: 96, marginTop: 20 }} />
          {Array.from({ length: participants.length || 2 }).map((_, i) => (
            <div key={i} className="skeleton skeleton-block" style={{ height: 100, marginTop: 12 }} />
          ))}
          <div className="skeleton skeleton-line" style={{ height: 48, marginTop: 20 }} />
        </div>
      </div>
    );
  }

  if (state === 'ERROR') {
    const failed = importData?.status === 'FAILED';
    return (
      <div className="confirm-participants-page">
        <div className="confirm-participants-content">
          <div className="confirm-participants-illustration">
            {failed ? <ProcessingFailedSvg /> : <ErrorSvg />}
          </div>
          <ErrorState
            title={failed ? "We couldn't process your chat." : 'Something went wrong'}
            message={errorMsg || (failed ? 'Your chat could not be processed.' : undefined)}
            onRetry={failed ? handleUploadAnother : handleRetry}
          />
          {!failed && (
            <button className="btn btn-secondary" onClick={handleUploadAnother}>
              Upload Another Chat
            </button>
          )}
        </div>
      </div>
    );
  }

  if (participants.length === 0) {
    return (
      <div className="confirm-participants-page">
        <div className="confirm-participants-content">
          <div className="confirm-participants-illustration">
            <NoParticipantsSvg />
          </div>
          <h2 className="confirm-participants-title">We couldn't identify anyone in this conversation.</h2>
          <p className="confirm-participants-subtitle">
            The chat file did not contain recognizable participants. Try a different export or check the
            file format.
          </p>
          <div className="confirm-participants-actions">
            <button className="btn btn-primary" onClick={handleRetry}>
              Try Again
            </button>
            <button className="btn btn-secondary" onClick={handleUploadAnother}>
              Upload Another Chat
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="confirm-participants-page">
      <header className="confirm-participants-header">
        <button
          type="button"
          className="confirm-participants-back"
          onClick={handleBack}
          aria-label="Back to processing"
          disabled={saving}
        >
          <BackIcon />
        </button>
        <div className="confirm-participants-illustration">
          <ParticipantsSvg />
        </div>
        <h1 className="confirm-participants-title">Who's in this conversation?</h1>
        <p className="confirm-participants-subtitle">
          We found {participants.length} {participants.length === 1 ? 'person' : 'people'} in your chat. You
          can confirm their names before we create your memories.
        </p>
      </header>

      <div className="confirm-participants-source">
        <SourceContext
          platform={fileTypeLabel(importData?.fileType)}
          fileName={fileName}
          messageCount={totalMessages}
          participantCount={participants.length}
          createdAt={createdAt}
        />
      </div>

      {errorMsg && (
        <div className="confirm-participants-error" role="alert">
          {errorMsg}
        </div>
      )}

      {isGroup && (
        <fieldset className="confirm-participants-focus">
          <legend className="confirm-participants-focus-legend">Story focus</legend>
          <div className="confirm-participants-focus-options">
            <label className="confirm-participants-focus-option">
              <input
                type="radio"
                name="focusMode"
                checked={focusMode === 'everyone'}
                onChange={() => setFocusMode('everyone')}
                disabled={saving}
              />
              <span>Everyone</span>
            </label>
            <label className="confirm-participants-focus-option">
              <input
                type="radio"
                name="focusMode"
                checked={focusMode === 'selected'}
                onChange={() => setFocusMode('selected')}
                disabled={saving}
              />
              <span>Selected people</span>
            </label>
          </div>
        </fieldset>
      )}

      <div className="confirm-participants-list">
        {participants.map((participant) => (
          <ParticipantIdentityCard
            key={participant.id}
            participant={participant}
            mode={isTwoPerson ? 'couple' : 'group'}
            isCurrentUserSelected={participant.isCurrentUser}
            isSelected={participant.isSelected}
            focusMode={focusMode}
            onMarkCurrentUser={() => markCurrentUser(participant)}
            onToggleSelected={() => toggleSelected(participant)}
            onRename={(name) => onRename(participant, name)}
            renaming={renamingId === participant.id}
            saving={saving}
          />
        ))}
      </div>

      <div className="confirm-participants-footer">
        <button
          className="btn btn-primary btn-lg"
          onClick={handleContinue}
          disabled={saving || renamingId !== null}
        >
          Save & Continue
        </button>
        <button
          className="btn btn-secondary"
          onClick={handleContinue}
          disabled={saving || renamingId !== null}
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}

function participantsLoaded(
  participants: ChatParticipant[],
  importLoading: boolean,
  participantsLoading: boolean
): boolean {
  return !participantsLoading && (!importLoading || participants.length > 0);
}

function computeFocusMode(participants: ChatParticipant[]): FocusMode {
  if (participants.length === 0) return 'everyone';
  const allSelected = participants.every((p) => p.isSelected !== false);
  return allSelected ? 'everyone' : 'selected';
}

function fileTypeLabel(fileType?: string | null): string {
  if (!fileType) return 'Conversation';
  return fileType === 'ZIP' ? 'WhatsApp conversation' : 'WhatsApp conversation';
}

function mapFetchError(err: { status?: number; message?: string; code?: string }): string {
  if (
    err?.status === 503 ||
    err?.code === 'DATABASE_UNAVAILABLE' ||
    err?.code === 'CONNECT_TIMEOUT' ||
    /CONNECT_TIMEOUT|database is taking too long/i.test(err?.message || '')
  ) {
    return 'The database is taking too long to respond. Please try again in a moment.';
  }
  switch (err?.status) {
    case 401:
      return 'Session required. Please sign in to continue.';
    case 403:
      return "You don't have access to this conversation.";
    case 404:
      return 'Conversation not found.';
    case 422:
      return 'Please check the participant information.';
    default:
      return err?.message || 'We couldn\'t load the conversation right now.';
  }
}

function mapMutationError(err: { status?: number; message?: string }): string {
  switch (err?.status) {
    case 401:
      return 'Session required. Please sign in to continue.';
    case 403:
      return "You don't have access to this conversation.";
    case 422:
      return 'Please check the participant information.';
    default:
      return 'We couldn\'t update the conversation right now.';
  }
}

function SourceContext({
  platform,
  fileName,
  messageCount,
  participantCount,
  createdAt,
}: {
  platform: string;
  fileName: string;
  messageCount: number;
  participantCount: number;
  createdAt: Date | null;
}) {
  return (
    <div className="participant-source-card">
      <span className="participant-source-platform">{platform}</span>
      <span className="participant-source-filename">{fileName}</span>
      <div className="participant-source-meta">
        <span>{messageCount} messages</span>
        <span>{participantCount} participants</span>
        {createdAt && <span>Imported {formatDate(createdAt)}</span>}
      </div>
    </div>
  );
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function ParticipantsSvg() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="9" cy="9" r="3.5" stroke="#3B1F38" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="3.5" stroke="#3B1F38" strokeWidth="1.5" />
      <path d="M12.8 7.2c.7-.3 1.4-.3 2.1-.1" stroke="#E89AAE" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M4.6 17.4c1.1-1.5 2.8-2.4 4.6-2.8" stroke="#3B1F38" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ProcessingFailedSvg() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="#C0392B" strokeWidth="2" />
      <line x1="15" y1="9" x2="9" y2="15" stroke="#C0392B" strokeWidth="2" strokeLinecap="round" />
      <line x1="9" y1="9" x2="15" y2="15" stroke="#C0392B" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function ErrorSvg() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="#E89AAE" strokeWidth="2" />
      <line x1="12" y1="8" x2="12" y2="12" stroke="#3B1F38" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="16" r="1.5" fill="#3B1F38" />
    </svg>
  );
}

function NoParticipantsSvg() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="#A8A49B" strokeWidth="2" />
      <path d="M9 9c0-1.7 1.3-3 3-3s3 1.3 3 3" stroke="#A8A49B" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="12" y1="16" x2="12" y2="16.01" stroke="#A8A49B" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function ParticipantsPage() {
  return (
    <Suspense
      fallback={
        <div className="confirm-participants-page">
          <LoadingState variant="full" />
        </div>
      }
    >
      <ParticipantsPageInner />
    </Suspense>
  );
}
