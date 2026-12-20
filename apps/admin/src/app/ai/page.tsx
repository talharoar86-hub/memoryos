'use client';

import { useState } from 'react';
import { activitySeries, aiTokenSeries, candidateBuckets, jobs, promptVersions, providers } from '@/lib/data';
import { fmtCompact, fmtCurrency, fmtNumber, fmtPercent, timeAgo } from '@/lib/format';
import { AreaChart, Bars, Donut } from '@/components/charts';
import { Badge, Callout, KV, PageHeader, Progress, Segmented, StatCard } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const costByFamily = [
  { label: 'Import candidates', value: 66, color: '#b96f8d' },
  { label: 'Story generation', value: 22, color: '#8a7fb8' },
  { label: 'Wrapped editorial', value: 8, color: '#d9a26a' },
  { label: 'Memory analysis', value: 4, color: '#ded6d0' },
];

export default function AiOperationsPage() {
  const [range, setRange] = useState('30');
  const points = range === '7' ? 7 : range === '14' ? 14 : 30;
  const labels = activitySeries[0].labels.slice(-points);
  const tokens = aiTokenSeries.slice(-points);

  return (
    <>
      <PageHeader
        kicker="Operations"
        title="AI Operations"
        sub="Provider health, token spend, prompt versions, and the generation queue. Gemini is the only implemented provider."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="key" size={15} /> Manage keys
            </button>
            <button type="button" className="btn btn-primary">
              <Icon name="ai" size={15} /> Open prompt registry
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <StatCard label="AI calls (30d)" value={128_420} delta={12.4} meta="All prompt families" icon="ai" />
        <StatCard label="Tokens used" value={18_240_000} delta={9.1} meta="Input and output combined" icon="database" tone="violet" format={(value) => fmtCompact(value)} />
        <StatCard label="Estimated spend" value={142.8} delta={7.3} meta="Gemini pricing model" icon="billing" tone="success" format={(value) => fmtCurrency(value, true)} />
        <StatCard label="Validation pass rate" value={97.2} delta={-0.6} meta="Zod schema rejections" icon="shield" tone="info" format={(value) => fmtPercent(value)} />
      </div>

      <div className="grid cols-3" style={{ marginBottom: 20 }}>
        {providers.map((provider, index) => (
          <section className={`card reveal reveal-${index + 1} is-hover`} key={provider.id}>
            <div className="card-head">
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <div className="card-title">{provider.name}</div>
                  <Badge tone={provider.status === 'ACTIVE' ? 'success' : 'warn'} dot>
                    {provider.status === 'ACTIVE' ? 'Active' : 'Not implemented'}
                  </Badge>
                </div>
                <div className="card-sub mono">{provider.model}</div>
              </div>
              <span className="stat-icon"><Icon name="ai" size={17} /></span>
            </div>
            <div className="card-body">
              {provider.status === 'ACTIVE' ? (
                <>
                  <div className="grid cols-3" style={{ gap: 10 }}>
                    <div>
                      <div className="stat-label">p95</div>
                      <div style={{ fontWeight: 650, marginTop: 3 }}>{provider.p95}s</div>
                    </div>
                    <div>
                      <div className="stat-label">Errors</div>
                      <div style={{ fontWeight: 650, marginTop: 3 }}>{provider.errorRate}%</div>
                    </div>
                    <div>
                      <div className="stat-label">Tokens</div>
                      <div style={{ fontWeight: 650, marginTop: 3 }}>{fmtCompact(provider.tokens)}</div>
                    </div>
                  </div>
                  <div className="divider" />
                  <KV
                    rows={[
                      { key: 'API key', value: <span className="mono">{provider.key}</span> },
                      { key: 'Spend', value: fmtCurrency(provider.cost) },
                      { key: 'Fallback', value: 'None configured' },
                    ]}
                  />
                </>
              ) : (
                <>
                  <Callout tone="warn" icon="alert">
                    {provider.note}
                  </Callout>
                  <div style={{ height: 10 }} />
                  <KV
                    rows={[
                      { key: 'API key', value: <span className="mono">{provider.key}</span> },
                      { key: 'Calls routed', value: '0' },
                    ]}
                  />
                </>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-2">
          <div className="chart-head">
            <div>
              <div className="card-title">Token consumption</div>
              <div className="card-sub">Daily tokens sent to the active provider</div>
            </div>
            <Segmented
              options={[
                { id: '7', label: '7d' },
                { id: '14', label: '14d' },
                { id: '30', label: '30d' },
              ]}
              active={range}
              onChange={setRange}
            />
          </div>
          <div className="chart-body">
            <AreaChart
              labels={labels}
              series={[{ name: 'Tokens', color: '#8a7fb8', values: tokens }]}
              formatValue={(value) => fmtCompact(value)}
            />
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Spend by workflow</div>
              <div className="card-sub">Share of the monthly AI bill</div>
            </div>
          </div>
          <div className="card-body">
            <Donut data={costByFamily} centerLabel="monthly spend" centerValue="$143" />
            <div className="divider" />
            <Callout tone="info" icon="zap">
              Chunk size is <strong>200 messages</strong> with <strong>12</strong> overlap and concurrency{' '}
              <strong>3</strong>. There is no hard token budget per import.
            </Callout>
          </div>
        </section>
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-2">
          <div className="card-head">
            <div>
              <div className="card-title">Prompt versions</div>
              <div className="card-sub">Validation pass rate and average token cost</div>
            </div>
            <Badge tone="rose">{promptVersions.length} active</Badge>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Family</th>
                  <th className="is-numeric">Calls</th>
                  <th>Pass rate</th>
                  <th className="is-numeric">Avg. tokens</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {promptVersions.map((prompt) => (
                  <tr key={prompt.id}>
                    <td className="mono">{prompt.version}</td>
                    <td><Badge tone="neutral">{prompt.family}</Badge></td>
                    <td className="is-numeric">{fmtNumber(prompt.calls)}</td>
                    <td style={{ minWidth: 140 }}>
                      <Progress value={prompt.passRate} tone={prompt.passRate < 96 ? 'warn' : 'success'} />
                      <span className="cell-sub">{prompt.passRate}%</span>
                    </td>
                    <td className="is-numeric">{fmtNumber(prompt.avgTokens)}</td>
                    <td className="muted">{timeAgo(prompt.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Candidate quality</div>
              <div className="card-sub">Score distribution</div>
            </div>
          </div>
          <div className="card-body">
            <Bars
              labels={candidateBuckets.map((bucket) => bucket.label)}
              values={candidateBuckets.map((bucket) => bucket.count)}
              formatValue={fmtNumber}
              highlightIndex={1}
            />
            <div className="divider" />
            <KV
              rows={[
                { key: 'Keep rate', value: '61.8%' },
                { key: 'Average review', value: '4m 12s' },
                { key: 'Rejected by schema', value: '2.8%' },
                { key: 'Duplicates merged', value: '6.1%' },
              ]}
            />
          </div>
        </section>
      </div>

      <section className="card reveal reveal-3">
        <div className="card-head">
          <div>
            <div className="card-title">Generation queue</div>
            <div className="card-sub">processing_jobs across imports, stories, Wrapped, and Studio</div>
          </div>
          <button type="button" className="btn btn-sm btn-outline">
            <Icon name="refresh" size={13} /> Refresh
          </button>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Kind</th>
                <th>Status</th>
                <th className="is-numeric">Attempts</th>
                <th className="is-numeric">Duration</th>
                <th>Worker</th>
                <th>Queued</th>
                <th style={{ width: 80 }} />
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td className="mono">{job.id}</td>
                  <td><Badge tone="neutral">{job.kind}</Badge></td>
                  <td>
                    <Badge tone={job.status === 'FAILED' ? 'danger' : job.status === 'COMPLETED' ? 'success' : job.status === 'PROCESSING' ? 'info' : 'warn'} dot>
                      {job.status}
                    </Badge>
                  </td>
                  <td className="is-numeric">{job.attempts}</td>
                  <td className="is-numeric muted">{job.duration > 0 ? `${job.duration}s` : '—'}</td>
                  <td className="mono muted">{job.worker}</td>
                  <td className="muted">{timeAgo(job.queuedAt)}</td>
                  <td>
                    <button type="button" className="btn btn-sm btn-ghost">
                      {job.status === 'FAILED' ? 'Retry' : 'Inspect'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="callout callout-warn" style={{ marginTop: 18 }}>
        <Icon name="alert" size={16} />
        <div>
          OpenAI and Anthropic classes exist but every generate method throws <span className="mono">NOT_IMPLEMENTED</span>.
          Switching <span className="mono">AI_PROVIDER</span> today would break generation.
        </div>
      </div>
    </>
  );
}
