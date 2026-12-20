'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useClerk } from '@clerk/nextjs';
import { useAccountDeletionImpact, useDeleteAccount, invalidateCache } from '@/hooks/useData';
import { LoadingState } from '@/components/LoadingState';
import { ErrorState } from '@/components/ErrorState';

export const dynamic = 'force-dynamic';

const DANGER = '#DC2626';
const CONFIRMATION_TOKEN = 'DELETE';

export default function DeleteAccountPage() {
  const { signOut } = useClerk();
  const { data: impact, loading, error, refetch } = useAccountDeletionImpact();
  const { remove, loading: deleting, error: deleteError } = useDeleteAccount();

  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ warnings: string[]; deletedAt: string } | null>(null);

  // Surface real server errors - a failed deletion must never look successful.
  useEffect(() => {
    if (deleteError) {
      setFatalError(
        deleteError.message ||
          'We could not complete the deletion. Nothing was confirmed as deleted - please try again.',
      );
    }
  }, [deleteError]);

  // Once the deletion is confirmed, leave the app automatically.
  useEffect(() => {
    if (!outcome) return;
    const timer = setTimeout(() => {
      void signOut({ redirectUrl: '/sign-in' });
    }, 6000);
    return () => clearTimeout(timer);
  }, [outcome, signOut]);

  async function terminateSessionAndExit() {
    invalidateCache();
    try {
      await signOut({ redirectUrl: '/sign-in' });
    } catch {
      window.location.href = '/sign-in';
    }
  }

  async function handleDelete() {
    if (!acknowledged || confirmation !== CONFIRMATION_TOKEN || deleting) return;
    setFatalError(null);

    const result = await remove(CONFIRMATION_TOKEN);
    if (!result) return; // the failure is surfaced through deleteError

    // Cleanup, then session termination, then redirect.
    invalidateCache();
    setOutcome({ warnings: result.warnings, deletedAt: result.deletedAt });
  }

  if (loading && !impact) return <LoadingState variant="full" />;

  if (error && !impact) {
    return (
      <div className="settings-container">
        <div className="settings-header">
          <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <div className="settings-title-group">
            <h1 className="settings-title" style={{ color: DANGER }}>Delete Account</h1>
            <p className="settings-subtitle">We could not calculate what would be deleted</p>
          </div>
        </div>
        <div className="settings-card">
          <div className="settings-card-body">
            <ErrorState message={error.message || 'Could not load your account data.'} onRetry={refetch} />
          </div>
        </div>
      </div>
    );
  }
  // Post-deletion state. Partial outcomes are reported, never hidden.
  if (outcome) {
    return (
      <div className="settings-container">
        <div className="settings-header">
          <div className="settings-title-group">
            <h1 className="settings-title">Account Deleted</h1>
            <p className="settings-subtitle">Deleted on {new Date(outcome.deletedAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-card-body">
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              Your profile, memories, stories, Wrapped retrospectives, uploads, collections and related data have been
              permanently removed from MemoryOS.
            </p>

            {outcome.warnings.length > 0 && (
              <div
                style={{
                  marginTop: 'var(--space-4)',
                  padding: 'var(--space-3)',
                  background: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  borderRadius: 'var(--radius-md)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 'var(--text-xs)', color: '#92400E', marginBottom: 'var(--space-2)' }}>
                  Completed with warnings
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px', fontSize: 'var(--text-xs)', color: '#92400E', lineHeight: 1.6 }}>
                  {outcome.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              className="settings-btn-primary"
              onClick={terminateSessionAndExit}
              style={{ marginTop: 'var(--space-4)', background: DANGER }}
            >
              Continue to sign in
            </button>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-2)' }}>
              You will be redirected automatically in a few seconds.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const deletedItems = (impact?.items || []).filter((item) => item.count > 0);

  return (
    <div className="settings-container">
      <div className="settings-header">
        <Link href="/settings" className="settings-back-btn" aria-label="Back to settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div className="settings-title-group">
          <h1 className="settings-title" style={{ color: DANGER }}>Delete Account</h1>
          <p className="settings-subtitle">Permanently delete your account and associated data</p>
        </div>
      </div>
{/* Warning */}
      <div className="settings-card" style={{ borderColor: '#FECACA' }}>
        <div className="settings-card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', color: DANGER, marginBottom: 'var(--space-3)' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <span style={{ fontWeight: 700, fontSize: 'var(--text-base)' }}>Warning: Irreversible Action</span>
          </div>

          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: 'var(--space-4)' }}>
            This deletes the account for <strong>{impact?.account.email}</strong>. Everything listed below is removed
            from the database immediately and cannot be recovered.
          </p>

          {/* Real, server-calculated impact - nothing is guessed client-side. */}
          <div className="settings-section-title" style={{ marginBottom: 'var(--space-2)' }}>
            What will be deleted
          </div>

          {deletedItems.length === 0 ? (
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
              No memories, collections or uploads are stored on this account yet - only the account itself is removed.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {deletedItems.map((item) => (
                <div
                  key={item.key}
                  style={{
                    padding: 'var(--space-3)',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: 'var(--radius-md)',
                  }}
                >
                  <div style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: '#B91C1C' }}>
                    {item.label}
                    {item.key === 'profile' ? '' : ` - ${item.count}`}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: '2px' }}>{item.description}</div>
                </div>
              ))}
            </div>
          )}

          {impact && impact.collections.length > 0 && (
            <div style={{ marginTop: 'var(--space-4)' }}>
              <div className="settings-section-title" style={{ marginBottom: 'var(--space-2)' }}>
                Collections being removed
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
                {impact.collections.map((collection) => (
                  <li key={collection.id}>
                    <strong>{collection.title}</strong>
                    {' - '}
                    {collection.role === 'OWNER' ? 'you own this collection' : 'you are the partner in this collection'}
                  </li>
                ))}
              </ul>
              {impact.collections.some((collection) => collection.role === 'PARTNER') && (
                <p style={{ fontSize: 'var(--text-xs)', color: '#991B1B', marginTop: 'var(--space-2)' }}>
                  Shared collections are deleted for every member, including data other people added.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
{/* Final confirmation */}
      <div className="settings-card" style={{ borderColor: '#FECACA' }}>
        <div className="settings-card-body">
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-2)', cursor: 'pointer', marginBottom: 'var(--space-4)' }}>
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              style={{ marginTop: '2px' }}
            />
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-primary)' }}>
              I understand that deleting my account is permanent, that everything listed above will be removed, and that
              it cannot be recovered.
            </span>
          </label>

          <div className="settings-input-group">
            <span className="settings-label">
              Type <strong>{CONFIRMATION_TOKEN}</strong> to confirm
            </span>
            <input
              type="text"
              className="settings-input"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              placeholder={CONFIRMATION_TOKEN}
              autoComplete="off"
              spellCheck={false}
              disabled={deleting}
              aria-label={`Type ${CONFIRMATION_TOKEN} to confirm account deletion`}
            />
            {confirmation.length > 0 && confirmation !== CONFIRMATION_TOKEN && (
              <span style={{ fontSize: 'var(--text-xs)', color: DANGER, marginTop: 'var(--space-1)' }}>
                Type {CONFIRMATION_TOKEN} exactly (uppercase) to enable deletion.
              </span>
            )}
          </div>

          {fatalError && (
            <div
              role="alert"
              style={{
                marginTop: 'var(--space-4)',
                padding: 'var(--space-3)',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                borderRadius: 'var(--radius-md)',
                fontSize: 'var(--text-xs)',
                color: '#B91C1C',
              }}
            >
              {fatalError}
            </div>
          )}

          <button
            type="button"
            onClick={handleDelete}
            disabled={!acknowledged || confirmation !== CONFIRMATION_TOKEN || deleting}
            className={acknowledged && confirmation === CONFIRMATION_TOKEN ? 'btn btn-danger' : 'settings-btn-primary'}
            style={{
              marginTop: 'var(--space-4)',
              width: '100%',
              background: acknowledged && confirmation === CONFIRMATION_TOKEN ? undefined : 'var(--color-border-subtle)',
              color: acknowledged && confirmation === CONFIRMATION_TOKEN ? undefined : 'var(--color-text-muted)',
              cursor: acknowledged && confirmation === CONFIRMATION_TOKEN && !deleting ? 'pointer' : 'not-allowed',
            }}
          >
            {deleting ? 'Deleting your account...' : 'Permanently Delete My Account'}
          </button>

          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginTop: 'var(--space-3)', lineHeight: 1.6 }}>
            The deletion runs on the server in a single transaction, verifies itself, removes your stored files and then
            ends your session. If any part cannot be completed you will be told explicitly.
          </p>
        </div>
      </div>
    </div>
  );
}