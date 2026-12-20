'use client';

import { useState } from 'react';
import { wrapped } from '@/lib/data';
import type { WrappedRow } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Donut } from '@/components/charts';
import { Badge, Callout, Drawer, KV, PageHeader, Segmented } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const slideTypes = [
  { label: 'Cover', value: 8, color: '#4a2746' },
  { label: 'Stats', value: 26, color: '#b96f8d' },
  { label: 'Highlights', value: 30, color: '#c9a0b6' },
  { label: 'Timeline', value: 18, color: '#8a7fb8' },
  { label: 'Quotes', value: 12, color: '#d9a26a' },
  { label: 'Closing', value: 6, color: '#ded6d0' },
];

const slideSequence = ['Cover', 'Message volume', 'Peak month', 'Top words', 'Longest streak', 'Favourite emoji', 'Highlight reel', 'Timeline', 'Inside jokes', 'Quote wall', 'Shared places', 'Closing'];

export default function WrappedPage() {
  const [period, setPeriod] = useState('2026');
  const [active, setActive] = useState<WrappedRow | null>(null);

  return (
    <>
      <PageHeader
        kicker="Content"
        title="Wrapped"
        sub="Yearly recaps built from an import. Every recap is scoped to one source import."
        actions={
          <button type="button" className="btn btn-primary">
            <Icon name="wrapped" size={15} /> Generate recap
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Recaps in view</span><span className="stat-icon"><Icon name="wrapped" size={17} /></span></div><div className="stat-value">{wrapped.length}</div><div className="stat-meta">2 periods</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Slides rendered</span><span className="stat-icon is-violet"><Icon name="image" size={17} /></span></div><div className="stat-value">{wrapped.reduce((sum, row) => sum + row.slides, 0)}</div><div className="stat-meta">12 per completed recap</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Views</span><span className="stat-icon is-info"><Icon name="eye" size={17} /></span></div><div className="stat-value">{fmtNumber(wrapped.reduce((sum, row) => sum + row.views, 0))}</div><div className="stat-meta">Opened in the player</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Downloads</span><span className="stat-icon is-success"><Icon name="download" size={17} /></span></div><div className="stat-value">{wrapped.reduce((sum, row) => sum + row.downloads, 0)}</div><div className="stat-meta">Image exports</div></div>
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-1">
          <div className="card-head">
            <div>
              <div className="card-title">Recaps</div>
              <div className="card-sub">One row per generated recap</div>
            </div>
            <Segmented
              options={[
                { id: '2026', label: '2026' },
                { id: '2025', label: '2025' },
              ]}
              active={period}
              onChange={setPeriod}
            />
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Collection</th>
                  <th>Period</th>
                  <th>Status</th>
                  <th className="is-numeric">Slides</th>
                  <th className="is-numeric">Views</th>
                  <th className="is-numeric">Downloads</th>
                  <th>Generated</th>
                </tr>
              </thead>
              <tbody>
                {wrapped
                  .filter((row) => row.period === period)
                  .map((row) => (
                    <tr key={row.id} className="is-clickable" onClick={() => setActive(row)}>
                      <td>
                        <span className="cell-strong">{row.collectionTitle}</span>
                        <span className="cell-sub">{row.id}</span>
                      </td>
                      <td><Badge tone="neutral">{row.period}</Badge></td>
                      <td>
                        <Badge tone={row.status === 'READY' ? 'success' : row.status === 'FAILED' ? 'danger' : 'info'} dot>
                          {row.status}
                        </Badge>
                      </td>
                      <td className="is-numeric">{row.slides}</td>
                      <td className="is-numeric">{row.views}</td>
                      <td className="is-numeric">{row.downloads}</td>
                      <td className="muted">{timeAgo(row.generatedAt)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card reveal reveal-2">
          <div className="card-head">
            <div>
              <div className="card-title">Slide mix</div>
              <div className="card-sub">Types across rendered slides</div>
            </div>
          </div>
          <div className="card-body">
            <Donut data={slideTypes} centerLabel="slides" centerValue="96" size={132} />
            <div className="divider" />
            <Callout tone="rose" icon="wrapped">
              The 12-slide renderer is feature-flagged as <span className="mono">wrapped_v2</span> for Premium users.
            </Callout>
          </div>
        </section>
      </div>

      <section className="card reveal reveal-2">
        <div className="card-head">
          <div>
            <div className="card-title">Render queue</div>
            <div className="card-sub">Recaps being generated right now</div>
          </div>
          <Badge tone="warn" dot>{wrapped.filter((row) => row.status === 'GENERATING').length} generating</Badge>
        </div>
        <div className="card-body">
          {wrapped.filter((row) => row.status === 'GENERATING').length === 0 ? (
            <p className="muted" style={{ fontSize: 13 }}>No active renders.</p>
          ) : (
            wrapped
              .filter((row) => row.status === 'GENERATING')
              .map((row) => (
                <div className="attention-item" key={row.id}>
                  <span className="attention-icon is-info"><Icon name="refresh" size={15} /></span>
                  <span className="attention-copy">
                    <strong>{row.collectionTitle}</strong>
                    <span>Rendering {row.slides} slides · started {timeAgo(row.generatedAt)}</span>
                  </span>
                  <Badge tone="info">GENERATING</Badge>
                </div>
              ))
          )}
        </div>
      </section>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active ? `${active.collectionTitle} · Wrapped ${active.period}` : 'Wrapped'}
        subtitle={active ? `${active.slides} slides · ${active.views} views · ${active.downloads} downloads` : undefined}
        footer={
          <>
            <button type="button" className="btn btn-outline"><Icon name="download" size={14} /> Download</button>
            <button type="button" className="btn btn-danger"><Icon name="trash" size={14} /> Delete recap</button>
          </>
        }
      >
        {active ? (
          <>
            <div className="drawer-section">
              <h4>Slides</h4>
              <div className="attention-list">
                {slideSequence.slice(0, active.slides).map((slide, index) => (
                  <div className="attention-item" key={slide}>
                    <span className="integration-logo" style={{ background: index === 0 ? 'var(--color-primary-accent-soft)' : 'var(--color-gray-100)' }}>
                      {index + 1}
                    </span>
                    <span className="attention-copy">
                      <strong>{slide}</strong>
                      <span>{index === 0 ? 'Cover' : index === active.slides - 1 ? 'Closing' : 'Stat / highlight'}</span>
                    </span>
                    <Badge tone={active.status === 'READY' ? 'success' : 'info'}>{active.status === 'READY' ? 'RENDERED' : 'QUEUED'}</Badge>
                  </div>
                ))}
              </div>
            </div>
            <div className="drawer-section">
              <h4>Metadata</h4>
              <KV
                rows={[
                  { key: 'Recap ID', value: <span className="mono">{active.id}</span> },
                  { key: 'Period', value: active.period },
                  { key: 'Status', value: active.status },
                  { key: 'Generated', value: timeAgo(active.generatedAt) },
                  { key: 'Source', value: 'One import, scoped in schema' },
                ]}
              />
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
