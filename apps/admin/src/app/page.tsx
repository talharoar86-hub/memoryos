'use client';

import Link from 'next/link';
import { useState } from 'react';
import { activitySeries, auditEvents, candidateBuckets, importStages, plans, users } from '@/lib/data';
import { fmtCompact, fmtCurrency, fmtNumber, timeAgo } from '@/lib/format';
import { AreaChart, Bars, Donut, Funnel } from '@/components/charts';
import { Avatar, Badge, Callout, PageHeader, Segmented, StatCard } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const attention = [
  { id: 'a1', label: 'Failed imports', detail: '4 imports need a retry or a fix', count: 4, tone: 'danger', icon: 'imports' as const, href: '/imports' },
  { id: 'a2', label: 'Open moderation reports', detail: '2 high severity, 3 medium', count: 7, tone: 'warn', icon: 'moderation' as const, href: '/moderation' },
  { id: 'a3', label: 'Failed notifications', detail: 'Email sender is not configured', count: 3, tone: 'warn', icon: 'notifications' as const, href: '/notifications' },
  { id: 'a4', label: 'Suspended accounts', detail: 'Review before reinstating', count: 1, tone: 'info', icon: 'users' as const, href: '/users' },
];

const rangeToPoints: Record<string, number> = { '7': 7, '14': 14, '30': 30 };

export default function OverviewPage() {
  const [range, setRange] = useState('30');
  const points = rangeToPoints[range];

  const labels = activitySeries[0].labels.slice(-points);
  const series = [
    { name: 'Memories viewed', color: '#b96f8d', values: activitySeries[0].values.slice(-points) },
    { name: 'Imports', color: '#8a7fb8', values: activitySeries[1].values.slice(-points) },
    { name: 'AI generations', color: '#d9a26a', values: activitySeries[2].values.slice(-points) },
  ];

  const planData = [
    { label: 'Free', value: plans[0].subscribers, color: '#ded6d0' },
    { label: 'Premium', value: plans[1].subscribers, color: '#b96f8d' },
    { label: 'Premium+', value: plans[2].subscribers, color: '#4a2746' },
  ];

  return (
    <>
      <PageHeader
        kicker="Thursday, 17 December 2026"
        title="Good evening, Ayesha"
        sub="The platform is healthy. Three imports are mid-pipeline, one report is high severity, and revenue is tracking 4.8% above last month."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="download" size={15} />
              Export report
            </button>
            <Link href="/audit" className="btn btn-primary">
              <Icon name="activity" size={15} />
              Live audit
            </Link>
          </>
        }
      />

      <div className="card hero reveal" style={{ marginBottom: 20 }}>
        <div className="hero-kicker">Operations overview</div>
        <div className="hero-title">Everything that needs a human, in one place.</div>
        <div className="hero-sub">
          Import recovery, moderation triage, and AI spend are the three areas that move fastest. The health strip
          below reflects the API and worker that are running on this machine.
        </div>
        <div className="hero-actions">
          <Link href="/imports" className="btn btn-primary">
            <Icon name="imports" size={15} />
            Review pipeline
          </Link>
          <Link href="/moderation" className="btn btn-outline">
            <Icon name="moderation" size={15} />
            Open moderation queue
          </Link>
        </div>
        <div className="hero-stats">
          <div className="hero-stat">
            <strong>128</strong>
            <span>Imports today</span>
          </div>
          <div className="hero-stat">
            <strong>6.4k</strong>
            <span>AI calls today</span>
          </div>
          <div className="hero-stat">
            <strong>61.8%</strong>
            <span>Candidate keep rate</span>
          </div>
          <div className="hero-stat">
            <strong>{fmtCurrency(48_920)}</strong>
            <span>MRR</span>
          </div>
        </div>
      </div>

      <div className="health-strip reveal reveal-1" style={{ marginBottom: 20 }}>
        <span className="health-item">
          <Icon name="server" size={14} /> API <strong>99.98%</strong>
        </span>
        <span className="health-item">
          <Icon name="activity" size={14} /> Worker <strong>Healthy</strong>
        </span>
        <span className="health-item">
          <Icon name="ai" size={14} /> Gemini p95 <strong>3.8s</strong>
        </span>
        <span className="health-item">
          <Icon name="database" size={14} /> DB <strong>42ms</strong>
        </span>
        <span className="health-item">
          <Icon name="clock" size={14} /> Queue <strong>3 jobs</strong>
        </span>
        <span className="spacer" />
        <Link href="/ai" className="link-more">
          AI operations <Icon name="chevronRight" size={13} />
        </Link>
      </div>

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <StatCard
          label="Total users"
          value={12_847}
          delta={6.2}
          meta="vs. last month"
          icon="users"
          series={activitySeries[0].values.slice(-14)}
        />
        <StatCard
          label="Active collections"
          value={3_912}
          delta={3.1}
          meta="68% of all collections"
          icon="collections"
          tone="violet"
          series={activitySeries[1].values.slice(-14)}
        />
        <StatCard
          label="Saved memories"
          value={184_209}
          delta={9.4}
          meta="64% AI, 36% manual"
          icon="memories"
          tone="info"
          series={activitySeries[2].values.slice(-14)}
        />
        <StatCard
          label="Monthly recurring revenue"
          value={48_920}
          delta={4.8}
          meta="3,735 paying users"
          icon="billing"
          tone="success"
          series={activitySeries[0].values.slice(-14).map((value) => value / 3)}
          format={(value) => fmtCurrency(value)}
        />
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-2">
          <div className="chart-head">
            <div>
              <div className="card-title">Platform activity</div>
              <div className="card-sub">Views, imports, and AI generations over time</div>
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
            <AreaChart labels={labels} series={series} formatValue={(value) => fmtCompact(value)} />
            <div className="chart-legend" style={{ marginTop: 10, paddingLeft: 4 }}>
              {series.map((entry) => (
                <span className="legend-item" key={entry.name}>
                  <span className="legend-dot" style={{ background: entry.color }} />
                  {entry.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Plan mix</div>
              <div className="card-sub">12,847 accounts across three tiers</div>
            </div>
            <Link href="/billing" className="link-more">
              Billing <Icon name="chevronRight" size={13} />
            </Link>
          </div>
          <div className="card-body">
            <Donut data={planData} centerLabel="paying" centerValue="29.1%" />
            <div className="divider" />
            <div className="kv">
              <div className="kv-row">
                <span className="kv-key">Premium ARPU</span>
                <span className="kv-val">$9.00</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Premium+ ARPU</span>
                <span className="kv-val">$19.00</span>
              </div>
              <div className="kv-row">
                <span className="kv-key">Monthly churn</span>
                <span className="kv-val">2.6%</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-2">
          <div className="card-head">
            <div>
              <div className="card-title">Import pipeline</div>
              <div className="card-sub">All imports in the last 30 days</div>
            </div>
            <Badge tone="success" dot>
              96.4% success
            </Badge>
          </div>
          <div className="card-body">
            <Funnel rows={importStages.map((stage, index) => ({ ...stage, tone: index === importStages.length - 1 ? 'primary' : 'rose' }))} />
            <div className="divider" />
            <div className="grid cols-3">
              <div>
                <div className="stat-label">Avg. processing</div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem', fontWeight: 650, marginTop: 4 }}>
                  3m 12s
                </div>
              </div>
              <div>
                <div className="stat-label">Candidates kept</div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem', fontWeight: 650, marginTop: 4 }}>
                  61.8%
                </div>
              </div>
              <div>
                <div className="stat-label">Failed today</div>
                <div style={{ fontFamily: 'var(--font-heading)', fontSize: '1.2rem', fontWeight: 650, marginTop: 4 }}>
                  4
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Needs attention</div>
              <div className="card-sub">Queues that are not empty</div>
            </div>
          </div>
          <div className="card-body">
            <div className="attention-list">
              {attention.map((item) => (
                <Link href={item.href} className="attention-item" key={item.id}>
                  <span
                    className={`attention-icon${item.tone === 'danger' ? ' is-danger' : item.tone === 'info' ? ' is-info' : ''}`}
                  >
                    <Icon name={item.icon} size={15} />
                  </span>
                  <span className="attention-copy">
                    <strong>{item.label}</strong>
                    <span>{item.detail}</span>
                  </span>
                  <span className="attention-count">{item.count}</span>
                  <Icon name="chevronRight" size={14} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="grid cols-2-1">
        <section className="card reveal reveal-2">
          <div className="card-head">
            <div>
              <div className="card-title">Recent admin activity</div>
              <div className="card-sub">Every mutating action is written to the audit log</div>
            </div>
            <Link href="/audit" className="link-more">
              View all <Icon name="chevronRight" size={13} />
            </Link>
          </div>
          <div className="card-body" style={{ paddingTop: 10 }}>
            {auditEvents.slice(0, 6).map((event) => (
              <div className="attention-item" key={event.id}>
                <Avatar name={event.actor} size="sm" />
                <span className="attention-copy">
                  <strong>
                    {event.actor} <span className="faint" style={{ fontWeight: 400 }}>{event.action}</span>
                  </strong>
                  <span>
                    {event.target} Â· {timeAgo(event.createdAt)}
                  </span>
                </span>
                <Badge tone={event.severity === 'CRITICAL' ? 'danger' : event.severity === 'WARN' ? 'warn' : 'neutral'}>
                  {event.severity}
                </Badge>
              </div>
            ))}
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">AI candidate quality</div>
              <div className="card-sub">Confidence buckets, last 30 days</div>
            </div>
          </div>
          <div className="card-body">
            <Bars
              labels={candidateBuckets.map((bucket) => bucket.label)}
              values={candidateBuckets.map((bucket) => bucket.count)}
              formatValue={(value) => fmtNumber(value)}
              highlightIndex={1}
            />
            <Callout tone="rose" icon="sparkles">
              <strong>58.8%</strong> of candidates score above 0.8. Prompt version <strong>memory-v1</strong> is
              current; <strong>story-v1</strong> passes 94.1% validation.
            </Callout>
          </div>
        </section>
      </div>

      <div className="card reveal reveal-4" style={{ marginTop: 20 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Newest accounts</div>
            <div className="card-sub">Registration, plan, and activity state</div>
          </div>
          <Link href="/users" className="link-more">
            All users <Icon name="chevronRight" size={13} />
          </Link>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Plan</th>
                <th>Status</th>
                <th className="is-numeric">Collections</th>
                <th className="is-numeric">Memories</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.slice(0, 5).map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="table-user">
                      <Avatar name={user.name} size="sm" />
                      <div className="table-user-copy">
                        <span className="u-name">{user.name}</span>
                        <span className="u-mail">{user.email}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge tone={user.plan === 'PREMIUM_PLUS' ? 'violet' : user.plan === 'PREMIUM' ? 'rose' : 'neutral'}>
                      {user.plan === 'PREMIUM_PLUS' ? 'Premium+' : user.plan === 'PREMIUM' ? 'Premium' : 'Free'}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={user.status === 'ACTIVE' ? 'success' : user.status === 'INVITED' ? 'info' : 'danger'} dot>
                      {user.status}
                    </Badge>
                  </td>
                  <td className="is-numeric">{user.collections}</td>
                  <td className="is-numeric">{fmtNumber(user.memories)}</td>
                  <td className="muted">{timeAgo(user.joinedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-foot">
          <Icon name="shield" size={14} />
          <span>Access to private memories is logged. Nothing on this page exposes content.</span>
        </div>
      </div>
    </>
  );
}

