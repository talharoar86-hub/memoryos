'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getImport, jobs, memories } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Avatar, Badge, Callout, EmptyState, KV, PageHeader, Progress } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const stageDefs = [
  { label: 'Upload stored', threshold: 1 },
  { label: 'Parsed messages', threshold: 15 },
  { label: 'Chunked for AI', threshold: 40 },
  { label: 'Candidates scored', threshold: 75 },
  { label: 'Ready for review', threshold: 92 },
  { label: 'Kept into memories', threshold: 100 },
];

export default function ImportDetailPage() {
  const params = useParams<{ id: string }>();
  const row = getImport(params.id);

  if (!row) {
    return (
      <div className="card">
        <EmptyState title="Import not found" body="This import does not exist in the current dataset." icon="imports" />
        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 24 }}>
          <Link href="/imports" className="btn btn-outline">
            <Icon name="chevronLeft" size={14} /> Back to imports
          </Link>
        </div>
      </div>
    );
  }

  const job = jobs.find((entry) => entry.kind === 'import.process') ?? jobs[0];
  const partner = row.userName.split(' ')[0] === 'Ayesha' ? 'Hamza Raza' : 'Partner';
  const candidates = memories.filter((memory) => memory.collectionId === row.collectionId).slice(0, 4);
  const failed = row.status === 'FAILED';
  const done = row.status === 'COMPLETED';

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <Link href="/imports" className="link-more">
          <Icon name="chevronLeft" size={14} /> Imports
        </Link>
      </div>

      <PageHeader
        kicker="Import detail"
        title={row.filename}
        sub={`${row.userName} · ${row.collectionTitle} · uploaded ${timeAgo(row.createdAt)}`}
        actions={
          failed ? (
            <>
              <button type="button" className="btn btn-outline">
                <Icon name="download" size={15} /> Download source
              </button>
              <button type="button" className="btn btn-primary">
                <Icon name="refresh" size={15} /> Retry import
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-outline">
                <Icon name="ban" size={15} /> Cancel
              </button>
              <button type="button" className="btn btn-primary" disabled={!done}>
                <Icon name="eye" size={15} /> Review candidates
              </button>
            </>
          )
        }
      />

      {row.error ? (
        <div style={{ marginBottom: 16 }}>
          <Callout tone="danger" icon="alert">
            <strong>{row.error}</strong> The source file stays stored so a retry does not require a new upload.
          </Callout>
        </div>
      ) : null}

      <div className="card reveal" style={{ padding: 20, marginBottom: 20 }}>
        <div className="row row-wrap" style={{ gap: 8, marginBottom: 14 }}>
          <Badge
            tone={failed ? 'danger' : done ? 'success' : row.status === 'CANDIDATES_READY' ? 'warn' : 'info'}
            dot
          >
            {row.status.replace('_', ' ')}
          </Badge>
          <Badge tone="neutral">{row.type}</Badge>
          <span className="tag">{row.stage}</span>
          <span className="spacer" />
          <span className="muted" style={{ fontSize: 12.5 }}>
            Import <span className="mono">{row.id}</span>
          </span>
        </div>
        <Progress
          value={row.progress}
          tone={failed ? 'danger' : done ? 'success' : 'rose'}
          label={`Pipeline · ${row.stage}`}
        />
        <div className="grid cols-4" style={{ marginTop: 18 }}>
          <div>
            <div className="stat-label">Messages</div>
            <div className="stat-value" style={{ fontSize: '1.25rem', marginTop: 4 }}>{fmtNumber(row.messages)}</div>
          </div>
          <div>
            <div className="stat-label">Candidates</div>
            <div className="stat-value" style={{ fontSize: '1.25rem', marginTop: 4 }}>{row.candidates}</div>
          </div>
          <div>
            <div className="stat-label">Kept</div>
            <div className="stat-value" style={{ fontSize: '1.25rem', marginTop: 4 }}>{row.kept}</div>
          </div>
          <div>
            <div className="stat-label">Duration</div>
            <div className="stat-value" style={{ fontSize: '1.25rem', marginTop: 4 }}>{row.duration > 0 ? `${row.duration}s` : '—'}</div>
          </div>
        </div>
      </div>

      <div className="grid cols-2-1">
        <div className="stack">
          <section className="card reveal reveal-1">
            <div className="card-head">
              <div>
                <div className="card-title">Pipeline</div>
                <div className="card-sub">Ordered stages with the current position</div>
              </div>
            </div>
            <div className="card-body">
              <div className="timeline">
                {stageDefs.map((stage, index) => {
                  const complete = row.progress >= stage.threshold;
                  const current =
                    !complete &&
                    (index === 0 || row.progress >= stageDefs[index - 1].threshold) &&
                    !failed;
                  const isFailed = failed && index === stageDefs.findIndex((entry) => row.progress < entry.threshold);
                  return (
                    <div className="timeline-item" key={stage.label}>
                      <span className={`timeline-dot ${isFailed ? 'is-danger' : complete ? 'is-on' : current ? 'is-active' : ''}`}>
                        <Icon name={complete ? 'check' : isFailed ? 'alert' : 'clock'} size={10} />
                      </span>
                      <div className="timeline-body">
                        <strong>{stage.label}</strong>
                        <div className="timeline-meta">
                          {complete
                            ? 'Completed'
                            : isFailed
                              ? 'Stopped here'
                              : current
                                ? row.stage
                                : 'Pending'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="card reveal reveal-2">
            <div className="card-head">
              <div>
                <div className="card-title">Candidate sample</div>
                <div className="card-sub">Highest scoring candidates from this import</div>
              </div>
              <Badge tone="rose">{row.candidates} total</Badge>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th className="is-numeric">Score</th>
                    <th className="is-numeric">Confidence</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(candidates.length > 0 ? candidates : memories.slice(0, 3)).map((memory, index) => (
                    <tr key={memory.id}>
                      <td>
                        <span className="cell-strong">{memory.title}</span>
                        <span className="cell-sub">{memory.excerpt.slice(0, 72)}…</span>
                      </td>
                      <td className="is-numeric">{(0.94 - index * 0.03).toFixed(2)}</td>
                      <td className="is-numeric">{memory.confidence}%</td>
                      <td>
                        <Badge tone={index === 0 ? 'success' : index === 1 ? 'warn' : 'neutral'}>
                          {index === 0 ? 'KEPT' : 'PENDING'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card reveal reveal-2">
            <div className="card-head">
              <div>
                <div className="card-title">Processing job</div>
                <div className="card-sub">Worker state and recovery data</div>
              </div>
            </div>
            <div className="card-body">
              <KV
                rows={[
                  { key: 'Job ID', value: <span className="mono">{job.id}</span> },
                  { key: 'Status', value: <Badge tone={job.status === 'FAILED' ? 'danger' : job.status === 'PROCESSING' ? 'info' : 'success'}>{job.status}</Badge> },
                  { key: 'Attempts', value: `${job.attempts} / 3` },
                  { key: 'Worker', value: job.worker },
                  { key: 'Queued', value: timeAgo(job.queuedAt) },
                  { key: 'Duration', value: `${job.duration}s` },
                  { key: 'Storage key', value: <span className="mono">imports/{row.id}/source.{row.type.toLowerCase()}</span> },
                ]}
              />
            </div>
          </section>

          <section className="card reveal reveal-3">
            <div className="card-head">
              <div>
                <div className="card-title">Participants</div>
                <div className="card-sub">Identity mapping for this chat</div>
              </div>
            </div>
            <div className="card-body">
              <div className="attention-list">
                <div className="attention-item">
                  <Avatar name={row.userName} size="sm" />
                  <span className="attention-copy">
                    <strong>{row.userName}</strong>
                    <span>Current user · selected</span>
                  </span>
                  <Badge tone="info">YOU</Badge>
                </div>
                <div className="attention-item">
                  <Avatar name={partner} size="sm" />
                  <span className="attention-copy">
                    <strong>{partner}</strong>
                    <span>Partner · selected</span>
                  </span>
                  <Badge tone="rose">PARTNER</Badge>
                </div>
                <div className="attention-item">
                  <span className="integration-logo">+3</span>
                  <span className="attention-copy">
                    <strong>3 other names</strong>
                    <span>Mapped as participants, not selected</span>
                  </span>
                  <Badge tone="neutral">EXCLUDED</Badge>
                </div>
              </div>
            </div>
          </section>

          <section className="card reveal reveal-4">
            <div className="card-head">
              <div>
                <div className="card-title">Ownership</div>
                <div className="card-sub">Authorization facts</div>
              </div>
            </div>
            <div className="card-body">
              <KV
                rows={[
                  { key: 'Collection', value: row.collectionTitle },
                  { key: 'Uploader', value: row.userName },
                  { key: 'Access check', value: <span style={{ color: 'var(--color-success)' }}>assertCollectionAccess</span> },
                  { key: 'File type', value: row.type },
                ]}
              />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
