'use client';

import { useMemo, useState } from 'react';
import { reports as seedReports } from '@/lib/data';
import type { ReportRow } from '@/lib/data';
import { timeAgo } from '@/lib/format';
import { Avatar, Badge, Callout, Drawer, EmptyState, KV, PageHeader, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const severityTone = (severity: ReportRow['severity']) =>
  severity === 'HIGH' ? 'danger' : severity === 'MEDIUM' ? 'warn' : 'neutral';

export default function ModerationPage() {
  const [rows, setRows] = useState<ReportRow[]>(seedReports);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('OPEN');
  const [active, setActive] = useState<ReportRow | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'OPEN' && row.status !== 'OPEN') return false;
      if (filter === 'RESOLVED' && row.status === 'OPEN') return false;
      if (!needle) return true;
      return (
        row.targetPreview.toLowerCase().includes(needle) ||
        row.reason.toLowerCase().includes(needle) ||
        row.reporter.toLowerCase().includes(needle)
      );
    });
  }, [rows, search, filter]);

  const decide = (id: string, status: 'RESOLVED' | 'DISMISSED') => {
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, status } : row)));
    setActive(null);
  };

  const open = rows.filter((row) => row.status === 'OPEN').length;
  const high = rows.filter((row) => row.status === 'OPEN' && row.severity === 'HIGH').length;

  return (
    <>
      <PageHeader
        kicker="Operations"
        title="Moderation"
        sub="Reports against comments, memories, media, and profiles. Decisions are logged to the audit trail."
        actions={
          <button type="button" className="btn btn-outline">
            <Icon name="settings" size={15} /> Rules
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Open reports</span><span className="stat-icon"><Icon name="flag" size={17} /></span></div><div className="stat-value">{open}</div><div className="stat-meta">Across 4 target types</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">High severity</span><span className="stat-icon is-violet"><Icon name="alert" size={17} /></span></div><div className="stat-value">{high}</div><div className="stat-meta">Respond within 4 hours</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Resolved today</span><span className="stat-icon is-info"><Icon name="check" size={17} /></span></div><div className="stat-value">5</div><div className="stat-meta">3 warned, 2 dismissed</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Median response</span><span className="stat-icon is-success"><Icon name="clock" size={17} /></span></div><div className="stat-value">1h 12m</div><div className="stat-meta">Within the 4h target</div></div>
      </div>

      <div className="grid cols-3" style={{ marginBottom: 20 }}>
        <div className="card is-hover reveal">
          <div className="card-body">
            <div className="row" style={{ gap: 12 }}>
              <span className="attention-icon is-danger"><Icon name="comment" size={16} /></span>
              <div style={{ flex: 1 }}>
                <div className="card-title">Reported comments</div>
                <div className="card-sub">Harassment and spam</div>
              </div>
              <span className="attention-count">4</span>
            </div>
          </div>
        </div>
        <div className="card is-hover reveal reveal-1">
          <div className="card-body">
            <div className="row" style={{ gap: 12 }}>
              <span className="attention-icon"><Icon name="image" size={16} /></span>
              <div style={{ flex: 1 }}>
                <div className="card-title">Flagged media</div>
                <div className="card-sub">Automated scan matches</div>
              </div>
              <span className="attention-count">2</span>
            </div>
          </div>
        </div>
        <div className="card is-hover reveal reveal-2">
          <div className="card-body">
            <div className="row" style={{ gap: 12 }}>
              <span className="attention-icon is-info"><Icon name="users" size={16} /></span>
              <div style={{ flex: 1 }}>
                <div className="card-title">Spam accounts</div>
                <div className="card-sub">Repeated link posting</div>
              </div>
              <span className="attention-count">1</span>
            </div>
          </div>
        </div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search reason, target, reporter…" />
        <div className="chips">
          {[
            { id: 'OPEN', label: 'Open' },
            { id: 'RESOLVED', label: 'Resolved' },
            { id: 'ALL', label: 'All' },
          ].map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`chip${filter === entry.id ? ' is-on' : ''}`}
              onClick={() => setFilter(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState title="Queue is clear" body="No reports match this filter." icon="moderation" />
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Target</th>
                  <th>Reason</th>
                  <th>Severity</th>
                  <th>Reporter</th>
                  <th>Reported</th>
                  <th>Status</th>
                  <th style={{ width: 170 }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="is-clickable" onClick={() => setActive(row)}>
                    <td>
                      <div style={{ minWidth: 220, maxWidth: 360 }}>
                        <span className="u-name">{row.targetType}</span>
                        <span className="u-mail" style={{ whiteSpace: 'normal' }}>{row.targetPreview}</span>
                      </div>
                    </td>
                    <td>{row.reason}</td>
                    <td><Badge tone={severityTone(row.severity)} dot>{row.severity}</Badge></td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <Avatar name={row.reporter} size="sm" />
                        <span style={{ fontSize: 12.5 }}>{row.reporter}</span>
                      </div>
                    </td>
                    <td className="muted">{timeAgo(row.createdAt)}</td>
                    <td>
                      <Badge tone={row.status === 'OPEN' ? 'warn' : row.status === 'RESOLVED' ? 'success' : 'neutral'}>{row.status}</Badge>
                    </td>
                    <td onClick={(event) => event.stopPropagation()}>
                      {row.status === 'OPEN' ? (
                        <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => decide(row.id, 'DISMISSED')}>
                            Dismiss
                          </button>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => decide(row.id, 'RESOLVED')}>
                            Resolve
                          </button>
                        </div>
                      ) : (
                        <span className="muted" style={{ fontSize: 12 }}>Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="callout callout-info" style={{ marginTop: 18 }}>
        <Icon name="shield" size={16} />
        <div>
          Reading the reported content is a separate step. The table shows a preview only; the full item opens in a
          read-only viewer with an audit entry.
        </div>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active ? `${active.targetType} report` : 'Report'}
        subtitle={active ? `${active.reason} · reported ${timeAgo(active.createdAt)}` : undefined}
        footer={
          active && active.status === 'OPEN' ? (
            <>
              <button type="button" className="btn btn-outline" onClick={() => decide(active.id, 'DISMISSED')}>
                Dismiss
              </button>
              <button type="button" className="btn btn-danger" onClick={() => decide(active.id, 'RESOLVED')}>
                <Icon name="check" size={14} /> Resolve
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-outline" onClick={() => setActive(null)}>Close</button>
          )
        }
      >
        {active ? (
          <>
            <div className="row row-wrap" style={{ gap: 8, marginBottom: 14 }}>
              <Badge tone={severityTone(active.severity)} dot>{active.severity}</Badge>
              <Badge tone={active.status === 'OPEN' ? 'warn' : 'success'}>{active.status}</Badge>
              <Badge tone="neutral">{active.targetType}</Badge>
            </div>
            <div className="drawer-section">
              <h4>Reported content</h4>
              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-body" style={{ fontSize: 13.5, lineHeight: 1.65 }}>
                  “{active.targetPreview}”
                </div>
              </div>
              <div style={{ height: 10 }} />
              <Callout tone="warn" icon="eye">
                Preview only. Opening the full item is audited and read-only in this prototype.
              </Callout>
            </div>
            <div className="drawer-section">
              <h4>Report facts</h4>
              <KV
                rows={[
                  { key: 'Report ID', value: <span className="mono">{active.id}</span> },
                  { key: 'Reason', value: active.reason },
                  { key: 'Reporter', value: active.reporter },
                  { key: 'Reported', value: timeAgo(active.createdAt) },
                  { key: 'Policy', value: active.severity === 'HIGH' ? 'Escalate to trust & safety' : 'Standard review' },
                ]}
              />
            </div>
            <div className="drawer-section">
              <h4>Decision note</h4>
              <textarea className="input textarea" placeholder="Optional note saved with the audit entry…" />
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
