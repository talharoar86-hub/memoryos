'use client';

import { useMemo, useState } from 'react';
import { notifications as seedNotifications } from '@/lib/data';
import type { NotificationRow } from '@/lib/data';
import { timeAgo } from '@/lib/format';
import { Donut } from '@/components/charts';
import { Avatar, Badge, Callout, Drawer, KV, PageHeader, Progress, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const channelTone = (channel: NotificationRow['channel']) =>
  channel === 'EMAIL' ? 'info' : channel === 'PUSH' ? 'violet' : 'rose';

const statusTone = (status: NotificationRow['status']) =>
  status === 'FAILED' ? 'danger' : status === 'QUEUED' ? 'warn' : status === 'DELIVERED' ? 'success' : 'neutral';

export default function NotificationsPage() {
  const [rows, setRows] = useState<NotificationRow[]>(seedNotifications);
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState('ALL');
  const [active, setActive] = useState<NotificationRow | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (channel !== 'ALL' && row.channel !== channel) return false;
      if (!needle) return true;
      return (
        row.title.toLowerCase().includes(needle) ||
        row.recipient.toLowerCase().includes(needle) ||
        row.type.toLowerCase().includes(needle)
      );
    });
  }, [rows, search, channel]);

  const retry = (id: string) => {
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, status: 'QUEUED', retryable: false } : row)));
    setActive(null);
  };

  const delivered = rows.filter((row) => row.status === 'DELIVERED' || row.status === 'READ').length;
  const failed = rows.filter((row) => row.status === 'FAILED').length;
  const queued = rows.filter((row) => row.status === 'QUEUED').length;

  const channelData = [
    { label: 'In-app', value: rows.filter((row) => row.channel === 'IN_APP').length, color: '#b96f8d' },
    { label: 'Email', value: rows.filter((row) => row.channel === 'EMAIL').length, color: '#8a7fb8' },
    { label: 'Push', value: rows.filter((row) => row.channel === 'PUSH').length, color: '#d9a26a' },
  ];

  return (
    <>
      <PageHeader
        kicker="Operations"
        title="Notifications"
        sub="In-app delivery is real. Email and push are still mocks, so failures here are expected."
        actions={
          <button type="button" className="btn btn-outline">
            <Icon name="refresh" size={15} /> Retry all failed
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Delivered</span><span className="stat-icon"><Icon name="check" size={17} /></span></div><div className="stat-value">{delivered}</div><div className="stat-meta">In-app, email, and push</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Failed</span><span className="stat-icon is-violet"><Icon name="alert" size={17} /></span></div><div className="stat-value">{failed}</div><div className="stat-meta">Missing sender or push token</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Queued</span><span className="stat-icon is-info"><Icon name="clock" size={17} /></span></div><div className="stat-value">{queued}</div><div className="stat-meta">Waiting on the dispatcher</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Delivery rate</span><span className="stat-icon is-success"><Icon name="activity" size={17} /></span></div><div className="stat-value">{Math.round((delivered / rows.length) * 100)}%</div><div className="stat-meta">Last 7 days</div></div>
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-1">
          <div className="card-head">
            <div>
              <div className="card-title">Delivery log</div>
              <div className="card-sub">Every notification written by the API</div>
            </div>
            <Badge tone="rose">{rows.length} events</Badge>
          </div>
          <div className="toolbar" style={{ padding: '14px 20px 0', marginBottom: 0 }}>
            <SearchInput value={search} onChange={setSearch} placeholder="Search recipient or title…" />
            <div className="chips">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'IN_APP', label: 'In-app' },
                { id: 'EMAIL', label: 'Email' },
                { id: 'PUSH', label: 'Push' },
              ].map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`chip${channel === entry.id ? ' is-on' : ''}`}
                  onClick={() => setChannel(entry.id)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Notification</th>
                  <th>Channel</th>
                  <th>Recipient</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th style={{ width: 80 }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="is-clickable" onClick={() => setActive(row)}>
                    <td>
                      <span className="cell-strong">{row.title}</span>
                      <span className="cell-sub">{row.type.replaceAll('_', ' ').toLowerCase()}</span>
                    </td>
                    <td><Badge tone={channelTone(row.channel)}>{row.channel.replace('_', '-')}</Badge></td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <Avatar name={row.recipient} size="sm" />
                        <span style={{ fontSize: 12.5 }}>{row.recipient}</span>
                      </div>
                    </td>
                    <td><Badge tone={statusTone(row.status)} dot>{row.status}</Badge></td>
                    <td className="muted">{timeAgo(row.createdAt)}</td>
                    <td onClick={(event) => event.stopPropagation()}>
                      {row.retryable ? (
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => retry(row.id)}>Retry</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="stack">
          <section className="card reveal reveal-2">
            <div className="card-head">
              <div>
                <div className="card-title">Channel mix</div>
                <div className="card-sub">Configured delivery paths</div>
              </div>
            </div>
            <div className="card-body">
              <Donut data={channelData} centerLabel="events" centerValue={String(rows.length)} size={128} />
            </div>
          </section>

          <section className="card reveal reveal-3">
            <div className="card-head">
              <div>
                <div className="card-title">Delivery health</div>
                <div className="card-sub">Provider configuration</div>
              </div>
            </div>
            <div className="card-body">
              <div className="progress-label"><span>In-app</span><strong>Healthy</strong></div>
              <Progress value={100} tone="success" />
              <div style={{ height: 12 }} />
              <div className="progress-label"><span>Email</span><strong>Mock</strong></div>
              <Progress value={0} tone="warn" />
              <div style={{ height: 12 }} />
              <div className="progress-label"><span>Push</span><strong>Mock</strong></div>
              <Progress value={0} tone="warn" />
              <div className="divider" />
              <KV
                rows={[
                  { key: 'Email provider', value: 'Not configured' },
                  { key: 'Push provider', value: 'Expo Push (stub)' },
                  { key: 'In-app table', value: 'notifications' },
                ]}
              />
            </div>
          </section>
        </div>
      </div>

      <div className="callout callout-warn">
        <Icon name="alert" size={16} />
        <div>
          The user preference <span className="mono">inAppNotifications</span> is not read by the notification writer.
          Turning the bell off does not stop these rows.
        </div>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.title ?? 'Notification'}
        subtitle={active ? `${active.type.replaceAll('_', ' ')} · ${active.channel}` : undefined}
        footer={
          active?.retryable ? (
            <button type="button" className="btn btn-primary" onClick={() => retry(active.id)}>
              <Icon name="refresh" size={14} /> Retry delivery
            </button>
          ) : (
            <button type="button" className="btn btn-outline" onClick={() => setActive(null)}>Close</button>
          )
        }
      >
        {active ? (
          <>
            <div className="row row-wrap" style={{ gap: 8, marginBottom: 14 }}>
              <Badge tone={channelTone(active.channel)}>{active.channel.replace('_', '-')}</Badge>
              <Badge tone={statusTone(active.status)} dot>{active.status}</Badge>
              {active.retryable ? <Badge tone="warn">Retryable</Badge> : null}
            </div>
            <KV
              rows={[
                { key: 'Notification ID', value: <span className="mono">{active.id}</span> },
                { key: 'Recipient', value: active.recipient },
                { key: 'Type', value: active.type },
                { key: 'Created', value: timeAgo(active.createdAt) },
                { key: 'Channel', value: active.channel },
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
{JSON.stringify({ type: active.type, channel: active.channel, recipient: active.recipient, title: active.title }, null, 2)}
              </pre>
            </div>
            {active.status === 'FAILED' ? (
              <Callout tone="danger" icon="alert">
                Email delivery failed because no sender is configured. Retrying will fail again until a provider key
                is added.
              </Callout>
            ) : null}
          </>
        ) : null}
      </Drawer>
    </>
  );
}
