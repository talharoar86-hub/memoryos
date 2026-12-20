'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { auditEvents, collections, getUser, memories } from '@/lib/data';
import { fmtCurrency, fmtNumber, timeAgo } from '@/lib/format';
import { Avatar, Badge, Callout, EmptyState, KV, Progress, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const user = getUser(params.id);
  const [tab, setTab] = useState('overview');

  if (!user) {
    return (
      <div className="card">
        <EmptyState title="User not found" body="This account does not exist in the current dataset." icon="users" />
        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 24 }}>
          <Link href="/users" className="btn btn-outline">
            <Icon name="chevronLeft" size={14} /> Back to users
          </Link>
        </div>
      </div>
    );
  }

  const owned = collections.filter((collection) => collection.ownerId === user.id);
  const userMemories = memories.filter((memory) => memory.author === user.name);
  const events = auditEvents.filter((event) => event.actor === user.name);
  const planLabel = user.plan === 'PREMIUM_PLUS' ? 'Premium+' : user.plan === 'PREMIUM' ? 'Premium' : 'Free';

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <Link href="/users" className="link-more">
          <Icon name="chevronLeft" size={14} /> Users
        </Link>
      </div>

      <div className="card reveal" style={{ padding: 22, marginBottom: 20 }}>
        <div className="row row-wrap" style={{ gap: 16 }}>
          <Avatar name={user.name} size="lg" online={user.status === 'ACTIVE'} />
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <div className="row row-wrap" style={{ gap: 8 }}>
              <h1 className="page-title" style={{ fontSize: '1.55rem' }}>{user.name}</h1>
              <Badge tone={user.status === 'ACTIVE' ? 'success' : user.status === 'INVITED' ? 'info' : 'danger'} dot>
                {user.status}
              </Badge>
              <Badge tone={user.role === 'ADMIN' ? 'violet' : user.role === 'SUPPORT' ? 'info' : 'neutral'}>{user.role}</Badge>
              <Badge tone={user.plan === 'PREMIUM_PLUS' ? 'violet' : user.plan === 'PREMIUM' ? 'rose' : 'neutral'}>
                {planLabel}
              </Badge>
            </div>
            <div className="muted" style={{ marginTop: 5, fontSize: 13 }}>
              {user.email} · {user.country} · joined {user.joinedAt.slice(0, 10)}
            </div>
            <div className="muted" style={{ marginTop: 3, fontSize: 12 }}>Last active {timeAgo(user.lastActive)}</div>
          </div>
          <div className="page-actions">
            <button type="button" className="btn btn-outline">
              <Icon name="mail" size={14} /> Email
            </button>
            <button type="button" className="btn btn-outline">
              <Icon name="eye" size={14} /> Impersonate
            </button>
            <button type="button" className="btn btn-danger">
              <Icon name="ban" size={14} /> {user.status === 'SUSPENDED' ? 'Reinstate' : 'Suspend'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal">
          <div className="stat-top"><span className="stat-label">Memories</span><span className="stat-icon"><Icon name="memories" size={17} /></span></div>
          <div className="stat-value">{fmtNumber(user.memories)}</div>
          <div className="stat-meta">{userMemories.length} authored in this view</div>
        </div>
        <div className="card stat reveal reveal-1">
          <div className="stat-top"><span className="stat-label">Collections</span><span className="stat-icon is-violet"><Icon name="collections" size={17} /></span></div>
          <div className="stat-value">{user.collections}</div>
          <div className="stat-meta">{owned.length} owned</div>
        </div>
        <div className="card stat reveal reveal-2">
          <div className="stat-top"><span className="stat-label">Imports</span><span className="stat-icon is-info"><Icon name="imports" size={17} /></span></div>
          <div className="stat-value">{user.imports}</div>
          <div className="stat-meta">Across all collections</div>
        </div>
        <div className="card stat reveal reveal-3">
          <div className="stat-top"><span className="stat-label">AI spend</span><span className="stat-icon is-success"><Icon name="billing" size={17} /></span></div>
          <div className="stat-value">{fmtCurrency(user.aiSpend)}</div>
          <div className="stat-meta">{fmtNumber(user.storageMb)} MB stored</div>
        </div>
      </div>

      <div className="grid cols-2-1">
        <div className="stack">
          <section className="card reveal reveal-1">
            <div className="card-head">
              <div>
                <div className="card-title">Account profile</div>
                <div className="card-sub">Identity and storage facts</div>
              </div>
            </div>
            <div className="card-body">
              <Tabs
                tabs={[
                  { id: 'overview', label: 'Overview' },
                  { id: 'collections', label: 'Collections', count: owned.length },
                  { id: 'activity', label: 'Activity', count: events.length },
                ]}
                active={tab}
                onChange={setTab}
              />

              {tab === 'overview' ? (
                <div className="grid cols-2">
                  <KV
                    rows={[
                      { key: 'Clerk ID', value: <span className="mono">{user.clerkId}</span> },
                      { key: 'Email', value: user.email },
                      { key: 'Timezone', value: user.timezone },
                      { key: 'Joined', value: user.joinedAt.slice(0, 10) },
                      { key: 'Last active', value: timeAgo(user.lastActive) },
                    ]}
                  />
                  <KV
                    rows={[
                      { key: 'AI tone', value: user.tone },
                      { key: 'Default visibility', value: user.defaultVisibility },
                      { key: 'Weekly digest', value: user.emailDigest ? 'On' : 'Off' },
                      { key: 'Push', value: user.pushEnabled ? 'On' : 'Off' },
                      { key: 'Storage used', value: `${fmtNumber(user.storageMb)} MB` },
                    ]}
                  />
                </div>
              ) : null}

              {tab === 'collections' ? (
                owned.length === 0 ? (
                  <EmptyState title="No collections owned" body="This user has not created a collection yet." icon="collections" />
                ) : (
                  <div className="attention-list">
                    {owned.map((collection) => (
                      <Link href={`/collections/${collection.id}`} className="attention-item" key={collection.id}>
                        <span className="integration-logo">{collection.title.slice(0, 1)}</span>
                        <span className="attention-copy">
                          <strong>{collection.title}</strong>
                          <span>
                            {collection.members} members · {collection.memories} memories · {collection.imports} imports
                          </span>
                        </span>
                        <Badge tone={collection.visibility === 'PRIVATE' ? 'neutral' : 'info'}>{collection.visibility}</Badge>
                        <Icon name="chevronRight" size={14} />
                      </Link>
                    ))}
                  </div>
                )
              ) : null}

              {tab === 'activity' ? (
                events.length === 0 ? (
                  <EmptyState title="No admin actions recorded" body="This account has no entries in the audit log." icon="audit" />
                ) : (
                  <div className="timeline">
                    {events.map((event) => (
                      <div className="timeline-item" key={event.id}>
                        <span className={`timeline-dot ${event.severity === 'CRITICAL' ? 'is-danger' : 'is-on'}`}>
                          <Icon name="activity" size={11} />
                        </span>
                        <div className="timeline-body">
                          <strong>{event.action}</strong> on {event.target}
                          <div className="timeline-meta">
                            {timeAgo(event.createdAt)} · {event.ip}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}
            </div>
          </section>

          <section className="card reveal reveal-2">
            <div className="card-head">
              <div>
                <div className="card-title">Authored memories</div>
                <div className="card-sub">Sample of memories written by this account</div>
              </div>
              <Link href="/memories" className="link-more">
                All memories <Icon name="chevronRight" size={13} />
              </Link>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Memory</th>
                    <th>Source</th>
                    <th>Visibility</th>
                    <th className="is-numeric">Confidence</th>
                    <th className="is-numeric">Media</th>
                  </tr>
                </thead>
                <tbody>
                  {userMemories.slice(0, 6).map((memory) => (
                    <tr key={memory.id}>
                      <td>
                        <span className="cell-strong">{memory.title}</span>
                        <span className="cell-sub">{memory.collectionTitle}</span>
                      </td>
                      <td><Badge tone={memory.source === 'AI' ? 'rose' : 'info'}>{memory.source}</Badge></td>
                      <td><Badge tone={memory.visibility === 'PRIVATE' ? 'neutral' : 'info'}>{memory.visibility}</Badge></td>
                      <td className="is-numeric">{memory.confidence}%</td>
                      <td className="is-numeric">{memory.media}</td>
                    </tr>
                  ))}
                  {userMemories.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <span className="muted">No authored memories in this dataset.</span>
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card reveal reveal-2">
            <div className="card-head">
              <div>
                <div className="card-title">Plan usage</div>
                <div className="card-sub">{planLabel} entitlement consumption</div>
              </div>
            </div>
            <div className="card-body">
              <Progress
                value={user.plan === 'PREMIUM_PLUS' ? 4 : user.plan === 'PREMIUM' ? user.memories / 5 : Math.min(100, user.memories * 2)}
                tone={user.memories > 250 && user.plan !== 'PREMIUM_PLUS' ? 'warn' : 'rose'}
                label={user.plan === 'PREMIUM_PLUS' ? 'Unlimited memories' : `Memory quota`}
              />
              <div style={{ height: 14 }} />
              <Progress
                value={Math.min(100, (user.storageMb / (user.plan === 'PREMIUM_PLUS' ? 10_240 : user.plan === 'PREMIUM' ? 5_120 : 1_024)) * 100)}
                tone="primary"
                label="Storage"
              />
              <div className="divider" />
              <KV
                rows={[
                  { key: 'Plan', value: planLabel },
                  { key: 'Renews', value: user.plan === 'FREE' ? '—' : '2027-01-08' },
                  { key: 'Provider', value: user.plan === 'FREE' ? '—' : 'Stripe' },
                ]}
              />
            </div>
          </section>

          <section className="card reveal reveal-3">
            <div className="card-head">
              <div>
                <div className="card-title">Devices</div>
                <div className="card-sub">Recent sessions</div>
              </div>
            </div>
            <div className="card-body">
              <div className="attention-list">
                <div className="attention-item">
                  <span className="attention-icon is-info"><Icon name="server" size={15} /></span>
                  <span className="attention-copy">
                    <strong>Chrome · Windows</strong>
                    <span>Karachi, PK · current session</span>
                  </span>
                  <Badge tone="success" dot>Active</Badge>
                </div>
                <div className="attention-item">
                  <span className="attention-icon is-info"><Icon name="server" size={15} /></span>
                  <span className="attention-copy">
                    <strong>Expo Go · iPhone</strong>
                    <span>Karachi, PK · 2 days ago</span>
                  </span>
                  <Badge tone="neutral">Idle</Badge>
                </div>
                <div className="attention-item">
                  <span className="attention-icon"><Icon name="server" size={15} /></span>
                  <span className="attention-copy">
                    <strong>Safari · macOS</strong>
                    <span>Dubai, AE · 9 days ago</span>
                  </span>
                  <Badge tone="neutral">Idle</Badge>
                </div>
              </div>
            </div>
          </section>

          <section className="card reveal reveal-4">
            <div className="card-head">
              <div>
                <div className="card-title">Danger zone</div>
                <div className="card-sub">Reversible unless stated</div>
              </div>
            </div>
            <div className="card-body stack" style={{ gap: 10 }}>
              <button type="button" className="btn btn-outline" style={{ justifyContent: 'flex-start' }}>
                <Icon name="refresh" size={14} /> Reset password
              </button>
              <button type="button" className="btn btn-outline" style={{ justifyContent: 'flex-start' }}>
                <Icon name="key" size={14} /> Revoke all sessions
              </button>
              <button type="button" className="btn btn-danger" style={{ justifyContent: 'flex-start' }}>
                <Icon name="trash" size={14} /> Delete account
              </button>
              <Callout tone="danger" icon="alert">
                Deletion is permanent and requires the literal confirmation <strong>DELETE</strong>. It is disabled in
                this frontend build.
              </Callout>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
