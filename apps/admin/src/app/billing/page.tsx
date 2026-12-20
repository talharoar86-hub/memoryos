'use client';

import { useState } from 'react';
import { invoices, monthLabels, plans, revenueSeries, churnSeries, subscriptions } from '@/lib/data';
import { fmtCurrency, fmtNumber, fmtPercent, fmtDate } from '@/lib/format';
import { AreaChart, Bars } from '@/components/charts';
import { Badge, Callout, KV, PageHeader, StatCard, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

export default function BillingPage() {
  const [tab, setTab] = useState('subscriptions');

  return (
    <>
      <PageHeader
        kicker="Revenue"
        title="Billing"
        sub="Plans, subscriptions, and invoices. Stripe and RevenueCat are modelled but not connected."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="download" size={15} /> Export ledger
            </button>
            <button type="button" className="btn btn-primary">
              <Icon name="billing" size={15} /> Edit plans
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <StatCard label="MRR" value={48_920} delta={4.8} meta="vs. November" icon="billing" format={(value) => fmtCurrency(value)} />
        <StatCard label="ARR" value={587_040} delta={4.8} meta="Annualised" icon="billing" tone="violet" format={(value) => fmtCurrency(value)} />
        <StatCard label="Paying users" value={3_735} delta={2.2} meta="29.1% of accounts" icon="users" tone="info" />
        <StatCard label="Monthly churn" value={2.6} delta={-0.4} meta="Improving" icon="activity" tone="success" format={(value) => fmtPercent(value)} />
      </div>

      <div className="grid cols-3" style={{ marginBottom: 20 }}>
        {plans.map((plan, index) => (
          <section
            className={`card is-hover reveal reveal-${index + 1}`}
            key={plan.id}
            style={plan.id === 'PREMIUM' ? { borderColor: 'var(--color-primary-accent)', boxShadow: '0 10px 30px rgba(232,154,174,0.18)' } : undefined}
          >
            <div className="card-head">
              <div>
                <div className="row" style={{ gap: 8 }}>
                  <div className="card-title">{plan.name}</div>
                  {plan.id === 'PREMIUM' ? <Badge tone="rose">Most popular</Badge> : null}
                </div>
                <div className="card-sub">
                  {plan.price === 0 ? 'Free forever' : `${fmtCurrency(plan.price)} per month`}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="stat-value" style={{ fontSize: '1.5rem' }}>{fmtCurrency(plan.price)}</div>
                <div className="stat-meta">/month</div>
              </div>
            </div>
            <div className="card-body">
              <div className="grid cols-2" style={{ gap: 10 }}>
                <div>
                  <div className="stat-label">Subscribers</div>
                  <div style={{ fontWeight: 650, marginTop: 3 }}>{fmtNumber(plan.subscribers)}</div>
                </div>
                <div>
                  <div className="stat-label">MRR</div>
                  <div style={{ fontWeight: 650, marginTop: 3 }}>{fmtCurrency(plan.mrr)}</div>
                </div>
                <div>
                  <div className="stat-label">Churn</div>
                  <div style={{ fontWeight: 650, marginTop: 3 }}>{plan.churn}%</div>
                </div>
                <div>
                  <div className="stat-label">Share</div>
                  <div style={{ fontWeight: 650, marginTop: 3 }}>
                    {Math.round((plan.subscribers / plans.reduce((sum, entry) => sum + entry.subscribers, 0)) * 100)}%
                  </div>
                </div>
              </div>
              <div className="divider" />
              <div className="kv">
                <div className="kv-row"><span className="kv-key">Memories</span><span className="kv-val">{plan.memories}</span></div>
                <div className="kv-row"><span className="kv-key">Stories</span><span className="kv-val">{plan.stories}</span></div>
                <div className="kv-row">
                  <span className="kv-key">Studio</span>
                  <span className="kv-val">
                    {plan.studio ? <Badge tone="success">Included</Badge> : <Badge tone="neutral">Locked</Badge>}
                  </span>
                </div>
                <div className="kv-row">
                  <span className="kv-key">Wrapped</span>
                  <span className="kv-val">
                    {plan.wrapped ? <Badge tone="success">Included</Badge> : <Badge tone="neutral">Locked</Badge>}
                  </span>
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      <div className="grid cols-2-1" style={{ marginBottom: 20 }}>
        <section className="card reveal reveal-2">
          <div className="chart-head">
            <div>
              <div className="card-title">Revenue</div>
              <div className="card-sub">Monthly recurring revenue, last 12 months</div>
            </div>
            <Badge tone="success" dot>+56% YoY</Badge>
          </div>
          <div className="chart-body">
            <AreaChart
              labels={monthLabels}
              series={[{ name: 'MRR', color: '#b96f8d', values: revenueSeries }]}
              formatValue={(value) => fmtCurrency(value, true)}
              height={230}
            />
          </div>
        </section>

        <section className="card reveal reveal-3">
          <div className="card-head">
            <div>
              <div className="card-title">Churn</div>
              <div className="card-sub">Monthly churn percentage</div>
            </div>
          </div>
          <div className="card-body">
            <Bars
              labels={monthLabels}
              values={churnSeries}
              formatValue={(value) => `${value.toFixed(1)}%`}
              highlightIndex={11}
            />
            <div className="divider" />
            <KV
              rows={[
                { key: 'Voluntary churn', value: '1.9%' },
                { key: 'Payment failure', value: '0.7%' },
                { key: 'Reactivations', value: '38 this month' },
              ]}
            />
          </div>
        </section>
      </div>

      <section className="card reveal reveal-2">
        <div className="card-head">
          <div>
            <div className="card-title">Billing records</div>
            <div className="card-sub">Subscriptions and invoices</div>
          </div>
          <button type="button" className="btn btn-sm btn-outline">
            <Icon name="download" size={13} /> Download
          </button>
        </div>
        <div className="card-body" style={{ paddingTop: 10 }}>
          <Tabs
            tabs={[
              { id: 'subscriptions', label: 'Subscriptions', count: subscriptions.length },
              { id: 'invoices', label: 'Invoices', count: invoices.length },
            ]}
            active={tab}
            onChange={setTab}
          />

          {tab === 'subscriptions' ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th>Provider</th>
                    <th className="is-numeric">MRR</th>
                    <th>Renews</th>
                    <th style={{ width: 70 }} />
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((row) => (
                    <tr key={row.id}>
                      <td className="cell-strong">{row.user}</td>
                      <td><Badge tone={row.plan === 'PREMIUM_PLUS' ? 'violet' : row.plan === 'PREMIUM' ? 'rose' : 'neutral'}>{row.plan}</Badge></td>
                      <td>
                        <Badge
                          tone={row.status === 'ACTIVE' ? 'success' : row.status === 'PAST_DUE' ? 'danger' : row.status === 'TRIALING' ? 'info' : 'neutral'}
                          dot
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td><Badge tone="outline">{row.provider}</Badge></td>
                      <td className="is-numeric">{fmtCurrency(row.mrr)}</td>
                      <td className="muted">{fmtDate(row.renewsAt)}</td>
                      <td>
                        <button type="button" className="icon-btn" aria-label="Subscription actions">
                          <Icon name="more" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Customer</th>
                    <th className="is-numeric">Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th style={{ width: 70 }} />
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((row) => (
                    <tr key={row.id}>
                      <td className="mono">{row.id}</td>
                      <td className="cell-strong">{row.user}</td>
                      <td className="is-numeric">{fmtCurrency(row.amount)}</td>
                      <td>
                        <Badge tone={row.status === 'PAID' ? 'success' : row.status === 'OPEN' ? 'warn' : 'neutral'}>{row.status}</Badge>
                      </td>
                      <td className="muted">{fmtDate(row.date)}</td>
                      <td>
                        <button type="button" className="icon-btn" aria-label="Invoice actions">
                          <Icon name="download" size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <div className="callout callout-danger" style={{ marginTop: 18 }}>
        <Icon name="alert" size={16} />
        <div>
          <strong>Known gap:</strong> billing routes return a hardcoded free plan and never read the{' '}
          <span className="mono">subscriptions</span> table. Changing a plan here does not change entitlements.
        </div>
      </div>
    </>
  );
}
