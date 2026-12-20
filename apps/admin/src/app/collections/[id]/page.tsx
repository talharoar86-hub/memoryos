'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { activitySeries, auditEvents, getCollection, imports, memories } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { AreaChart } from '@/components/charts';
import {
  Avatar,
  Badge,
  Callout,
  EmptyState,
  KV,
  Progress,
  Tabs,
  ToggleRow,
} from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

export default function CollectionDetailPage() {
  const params = useParams<{ id: string }>();
  const collection = getCollection(params.id);
  const [tab, setTab] = useState('overview');
  const [memberInvites, setMemberInvites] = useState(collection?.memberInvites ?? false);
  const [storyContributions, setStoryContributions] = useState(collection?.storyContributions ?? true);
  const [mediaUploads, setMediaUploads] = useState(collection?.mediaUploads ?? true);

  if (!collection) {
    return (
      <div className="card">
        <EmptyState title="Collection not found" body="This collection does not exist in the current dataset." icon="collections" />
        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 24 }}>
          <Link href="/collections" className="btn btn-outline">
            <Icon name="chevronLeft" size={14} /> Back to collections
          </Link>
        </div>
      </div>
    );
  }

  const partnerName = collection.title.includes(' & ') ? collection.title.split(' & ')[1] : null;
  const memberRows = [
    { name: collection.ownerName, email: 'owner@memoryos.app', role: 'OWNER', joined: collection.anniversary, lastActive: collection.lastActivity },
    ...(partnerName ? [{ name: partnerName, email: 'partner@memoryos.app', role: 'EDITOR', joined: collection.anniversary, lastActive: '2026-12-16T20:12:00Z' }] : []),
    ...(collection.members > 2
      ? Array.from({ length: collection.members - 2 }, (_, index) => ({
          name: ['Nadia Malik', 'Omar Siddiqui', 'Aisha Noor', 'Rayan Shah'][index % 4],
          email: `member${index + 3}@memoryos.app`,
          role: index === 0 ? 'CONTRIBUTOR' : 'VIEWER',
          joined: '2025-04-12',
          lastActive: '2026-12-14T09:44:00Z',
        }))
      : []),
  ];

  const collectionImports = imports.filter((row) => row.collectionId === collection.id);
  const collectionMemories = memories.filter((memory) => memory.collectionId === collection.id);
  const events = auditEvents.filter((event) => event.target.includes(collection.title)).slice(0, 4);

  const labels = activitySeries[0].labels.slice(-14);

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <Link href="/collections" className="link-more">
          <Icon name="chevronLeft" size={14} /> Collections
        </Link>
      </div>

      <div className="card reveal" style={{ padding: 22, marginBottom: 20 }}>
        <div className="row row-wrap" style={{ gap: 16 }}>
          <span
            className={`template-art ${collection.cover}`}
            style={{ width: 76, height: 76, borderRadius: 20, fontSize: 26, flex: '0 0 auto' }}
          >
            {collection.title.slice(0, 1)}
          </span>
          <div style={{ flex: '1 1 280px', minWidth: 0 }}>
            <div className="row row-wrap" style={{ gap: 8 }}>
              <h1 className="page-title" style={{ fontSize: '1.55rem' }}>{collection.title}</h1>
              <Badge tone={collection.visibility === 'PRIVATE' ? 'neutral' : collection.visibility === 'LINK' ? 'warn' : 'info'}>
                {collection.visibility}
              </Badge>
              <Badge tone={collection.health < 50 ? 'danger' : collection.health < 75 ? 'warn' : 'success'} dot>
                Health {collection.health}%
              </Badge>
            </div>
            <div className="muted" style={{ marginTop: 5, fontSize: 13 }}>
              Owned by {collection.ownerName} Â· {collection.members} members Â· {collection.category} Â· anniversary{' '}
              {collection.anniversary}
            </div>
            <div className="row" style={{ marginTop: 9, gap: 14, fontSize: 12.5 }}>
              <span className="health-item"><Icon name="clock" size={13} /> Active {timeAgo(collection.lastActivity)}</span>
              <span className="health-item"><Icon name="imports" size={13} /> {collectionImports.length} imports in view</span>
            </div>
          </div>
          <div className="page-actions">
            <button type="button" className="btn btn-outline">
              <Icon name="external" size={14} /> Open in app
            </button>
            <button type="button" className="btn btn-danger">
              <Icon name="ban" size={14} /> Restrict
            </button>
          </div>
        </div>
      </div>

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Memories</span><span className="stat-icon"><Icon name="memories" size={17} /></span></div><div className="stat-value">{fmtNumber(collection.memories)}</div><div className="stat-meta">{collectionMemories.length} in this view</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Members</span><span className="stat-icon is-info"><Icon name="users" size={17} /></span></div><div className="stat-value">{collection.members}</div><div className="stat-meta">1 owner, {collection.members - 1} contributors</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Stories</span><span className="stat-icon is-violet"><Icon name="stories" size={17} /></span></div><div className="stat-value">{collection.stories}</div><div className="stat-meta">{collection.wrapped} Wrapped recaps</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Imports</span><span className="stat-icon is-success"><Icon name="imports" size={17} /></span></div><div className="stat-value">{collection.imports}</div><div className="stat-meta">{collection.imports} total, all time</div></div>
      </div>

      <div className="card reveal reveal-2" style={{ padding: 20 }}>
        <Tabs
          tabs={[
            { id: 'overview', label: 'Overview' },
            { id: 'members', label: 'Members', count: collection.members },
            { id: 'settings', label: 'Settings' },
            { id: 'activity', label: 'Activity' },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === 'overview' ? (
          <div className="grid cols-2-1">
            <div className="stack">
              <div>
                <div className="chart-head" style={{ padding: '12px 0 0' }}>
                  <div>
                    <div className="card-title">Memory activity</div>
                    <div className="card-sub">Memories viewed in this collection, last 14 days</div>
                  </div>
                  <Badge tone="success" dot>Healthy</Badge>
                </div>
                <div className="chart-body" style={{ padding: '10px 0 0' }}>
                  <AreaChart
                    labels={labels}
                    series={[
                      { name: 'Memories viewed', color: '#b96f8d', values: activitySeries[0].values.slice(-14) },
                      { name: 'New memories', color: '#8a7fb8', values: activitySeries[1].values.slice(-14).map((value) => Math.round(value / 3)) },
                    ]}
                    height={200}
                    formatValue={(value) => fmtNumber(value)}
                  />
                </div>
              </div>

              <div>
                <div className="card-title" style={{ marginBottom: 10 }}>Recent imports</div>
                {collectionImports.length === 0 ? (
                  <EmptyState title="No imports in this view" body="Imports appear here once a member uploads a TXT or ZIP export." icon="imports" />
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>File</th>
                          <th>Status</th>
                          <th className="is-numeric">Messages</th>
                          <th className="is-numeric">Candidates</th>
                        </tr>
                      </thead>
                      <tbody>
                        {collectionImports.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <span className="cell-strong mono">{row.filename}</span>
                              <span className="cell-sub">{timeAgo(row.createdAt)} Â· {row.type}</span>
                            </td>
                            <td><Badge tone={row.status === 'FAILED' ? 'danger' : row.status === 'COMPLETED' ? 'success' : 'warn'}>{row.status}</Badge></td>
                            <td className="is-numeric">{fmtNumber(row.messages)}</td>
                            <td className="is-numeric">{row.candidates}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="stack">
              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-head" style={{ padding: '0 0 10px' }}>
                  <div className="card-title">Collection facts</div>
                </div>
                <KV
                  rows={[
                    { key: 'Visibility', value: collection.visibility },
                    { key: 'Category', value: collection.category },
                    { key: 'Anniversary', value: collection.anniversary },
                    { key: 'Tone override', value: collection.toneOverride },
                    { key: 'Member invites', value: memberInvites ? 'Allowed' : 'Owner only' },
                    { key: 'Story contributions', value: storyContributions ? 'Allowed' : 'Owner only' },
                  ]}
                />
              </div>

              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-head" style={{ padding: '0 0 10px' }}>
                  <div className="card-title">Engagement</div>
                </div>
                <Progress value={collection.health} tone={collection.health < 50 ? 'danger' : collection.health < 75 ? 'warn' : 'success'} label="Collection health" />
                <div style={{ height: 14 }} />
                <Progress value={Math.min(100, (collection.stories / 6) * 100)} label="Story coverage" />
                <div style={{ height: 14 }} />
                <Progress value={Math.min(100, (collection.wrapped / 4) * 100)} label="Wrapped coverage" tone="primary" />
                <div className="divider" />
                <Callout tone="info" icon="shield">
                  This view is read-only. Changing settings is disabled in the frontend prototype.
                </Callout>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'members' ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Last active</th>
                  <th style={{ width: 80 }} />
                </tr>
              </thead>
              <tbody>
                {memberRows.map((member) => (
                  <tr key={member.email}>
                    <td>
                      <div className="table-user">
                        <Avatar name={member.name} size="sm" />
                        <div className="table-user-copy">
                          <span className="u-name">{member.name}</span>
                          <span className="u-mail">{member.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone={member.role === 'OWNER' ? 'violet' : member.role === 'EDITOR' ? 'rose' : member.role === 'CONTRIBUTOR' ? 'info' : 'neutral'}>
                        {member.role}
                      </Badge>
                    </td>
                    <td className="muted">{member.joined}</td>
                    <td className="muted">{timeAgo(member.lastActive)}</td>
                    <td>
                      <button type="button" className="icon-btn" aria-label={`Manage ${member.name}`}>
                        <Icon name="more" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === 'settings' ? (
          <div className="grid cols-2">
            <div>
              <div className="card-title" style={{ marginBottom: 6 }}>Member permissions</div>
              <div className="card-sub" style={{ marginBottom: 12 }}>Stored in `relationships.settings` as jsonb.</div>
              <ToggleRow
                title="Member invites"
                description="Let editors invite new members to this collection."
                checked={memberInvites}
                onChange={setMemberInvites}
              />
              <ToggleRow
                title="Story contributions"
                description="Members can add text, notes, and media to stories."
                checked={storyContributions}
                onChange={setStoryContributions}
              />
              <ToggleRow
                title="Member media uploads"
                description="Allow members to attach media to memories."
                checked={mediaUploads}
                onChange={setMediaUploads}
              />
            </div>
            <div>
              <div className="card-title" style={{ marginBottom: 6 }}>Generation</div>
              <div className="card-sub" style={{ marginBottom: 12 }}>Tone affects story prompts when enforced.</div>
              <div className="field" style={{ marginBottom: 14 }}>
                <span className="field-label">Tone override</span>
                <select className="select" defaultValue={collection.toneOverride} style={{ width: '100%' }}>
                  <option value="warm">Warm</option>
                  <option value="nostalgic">Nostalgic</option>
                  <option value="concise">Concise</option>
                  <option value="poetic">Poetic</option>
                </select>
              </div>
              <div className="field">
                <span className="field-label">Custom prompt rules</span>
                <textarea className="input textarea" placeholder="No rules configured for this collection." />
              </div>
              <div style={{ height: 14 }} />
              <Callout tone="warn" icon="alert">
                <strong>Known gap:</strong> custom prompt rules have no editor and are not injected into prompts in
                the current API.
              </Callout>
            </div>
          </div>
        ) : null}

        {tab === 'activity' ? (
          <div className="timeline">
            {events.length === 0 ? (
              <EmptyState title="No audit events for this collection" body="Member activity lives in the collection activity feed, not the admin audit log." icon="audit" />
            ) : (
              events.map((event) => (
                <div className="timeline-item" key={event.id}>
                  <span className="timeline-dot is-on"><Icon name="activity" size={11} /></span>
                  <div className="timeline-body">
                    <strong>{event.actor}</strong> {event.action} on {event.target}
                    <div className="timeline-meta">{timeAgo(event.createdAt)} Â· {event.ip}</div>
                  </div>
                </div>
              ))
            )}
            <div className="divider" />
            <div className="row" style={{ gap: 10 }}>
              <Avatar name={collection.ownerName} size="sm" />
              <span className="muted" style={{ fontSize: 12.5 }}>
                Last collection activity {timeAgo(collection.lastActivity)} by {collection.ownerName}
              </span>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

