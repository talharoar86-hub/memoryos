'use client';

import { useMemo, useState } from 'react';
import { auditEvents } from '@/lib/data';
import type { AuditRow } from '@/lib/data';
import { fmtNumber, fmtDateTime, timeAgo } from '@/lib/format';
import { Bars } from '@/components/charts';
import { Avatar, Badge, Callout, Drawer, KV, PageHeader, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const severityTone = (severity: AuditRow['severity']) =>
  severity === 'CRITICAL' ? 'danger' : severity === 'WARN' ? 'warn' : 'neutral';

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [active, setActive] = useState<AuditRow | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return auditEvents.filter((event) => {
      if (severity !== 'ALL' && event.severity !== severity) return false;
      if (!needle) return true;
      return (
        event.actor.toLowerCase().includes(needle) ||
        event.action.toLowerCase().includes(needle) ||
        event.target.toLowerCase().includes(needle) ||
        event.ip.toLowerCase().includes(needle)
      );
    });
  }, [search, severity]);

  const actorCounts = Object.entries(
    auditEvents.reduce<Record<string, number>>((accumulator, event) => {
      accumulator[event.actor] = (accumulator[event.actor] ?? 0) + 1;
      return accumulator;
    }, {})
  ).sort((left, right) => right[1] - left[1]);

  return (
    <>
      <PageHeader
        kicker="System"
        title="Audit log"
        sub="Append-only record of admin and system actions. Each entry carries an actor, target, IP, and payload."
        actions={
          <button type="button" className="btn btn-outline">
            <Icon name="download" size={15} /> Export range
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Events today</span><span className="stat-icon"><Icon name="audit" size={17} /></span></div><div className="stat-value">48</div><div className="stat-meta">Across all admins</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Critical events</span><span className="stat-icon is-violet"><Icon name="alert" size={17} /></span></div><div className="stat-value">{auditEvents.filter((event) => event.severity === 'CRITICAL').length}</div><div className="stat-meta">Role and billing changes</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Active actors</span><span className="stat-icon is-info"><Icon name="users" size={17} /></span></div><div className="stat-value">{actorCounts.length}</div><div className="stat-meta">2 admins, 1 support, system</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Retention</span><span className="stat-icon is-success"><Icon name="clock" size={17} /></span></div><div className="stat-value">90d</div><div className="stat-meta">Then archived to cold storage</div></div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search actor, action, target, IP…" />
        <div className="chips">
          {[
            { id: 'ALL', label: 'All severity' },
            { id: 'CRITICAL', label: 'Critical' },
            { id: 'WARN', label: 'Warning' },
            { id: 'INFO', label: 'Info' },
          ].map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`chip${severity === entry.id ? ' is-on' : ''}`}
              onClick={() => setSeverity(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Severity</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((event) => (
                <tr key={event.id} className="is-clickable" onClick={() => setActive(event)}>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(event.createdAt)}</td>
                  <td>
                    <div className="row" style={{ gap: 7 }}>
                      {event.actor === 'System' ? (
                        <span className="integration-logo" style={{ width: 27, height: 27, borderRadius: 8, fontSize: 10 }}>SYS</span>
                      ) : (
                        <Avatar name={event.actor} size="sm" />
                      )}
                      <div className="table-user-copy">
                        <span className="u-name">{event.actor}</span>
                        <span className="u-mail">{event.actorRole}</span>
                      </div>
                    </div>
                  </td>
                  <td className="mono">{event.action}</td>
                  <td>{event.target}</td>
                  <td><Badge tone={severityTone(event.severity)} dot>{event.severity}</Badge></td>
                  <td className="mono muted">{event.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          <span>Showing {filtered.length} of {auditEvents.length} events</span>
          <span className="muted">Append-only · no edit or delete path exists</span>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 20 }}>
        <section className="card reveal reveal-2">
          <div className="card-head">
            <div>
              <div className="card-title">Actor breakdown</div>
              <div className="card-sub">Events in this window</div>
            </div>
          </div>
          <div className="card-body">
            <Bars
              labels={actorCounts.map(([name]) => name.split(' ')[0])}
              values={actorCounts.map(([, count]) => count)}
              formatValue={fmtNumber}
              highlightIndex={0}
            />
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Integrity</div>
              <div className="card-sub">How this log is protected</div>
            </div>
          </div>
          <div className="card-body">
            <KV
              rows={[
                { key: 'Storage', value: 'activity_events + admin audit table' },
                { key: 'Mutation', value: 'Insert only' },
                { key: 'PII policy', value: 'IP retained 90 days' },
                { key: 'Export', value: 'CSV and JSON' },
                { key: 'Last verified', value: timeAgo('2026-12-17T16:02:00Z') },
              ]}
            />
            <div style={{ height: 12 }} />
            <Callout tone="info" icon="shield">
              Deleting an admin does not delete their audit entries. Actor names are denormalised on write so history
              survives account removal.
            </Callout>
          </div>
        </section>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active ? active.action : 'Audit event'}
        subtitle={active ? `${active.actor} · ${fmtDateTime(active.createdAt)}` : undefined}
        footer={<button type="button" className="btn btn-outline" onClick={() => setActive(null)}>Close</button>}
      >
        {active ? (
          <>
            <div className="row row-wrap" style={{ gap: 8, marginBottom: 14 }}>
              <Badge tone={severityTone(active.severity)} dot>{active.severity}</Badge>
              <Badge tone="neutral">{active.actorRole}</Badge>
              <span className="tag mono">{active.id}</span>
            </div>
            <KV
              rows={[
                { key: 'Actor', value: active.actor },
                { key: 'Action', value: <span className="mono">{active.action}</span> },
                { key: 'Target', value: active.target },
                { key: 'IP address', value: <span className="mono">{active.ip}</span> },
                { key: 'Timestamp', value: fmtDateTime(active.createdAt) },
              ]}
            />
            <div className="drawer-section">
              <h4>Payload</h4>
              <pre
                className="mono"
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'var(--color-gray-50)',
                  border: '1px solid var(--color-border)',
                  overflowX: 'auto',
                  fontSize: 11.5,
                  lineHeight: 1.6,
                }}
              >
{JSON.stringify(JSON.parse(active.payload), null, 2)}
              </pre>
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
