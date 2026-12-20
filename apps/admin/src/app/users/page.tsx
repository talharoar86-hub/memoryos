'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { users } from '@/lib/data';
import type { Plan, Role, User } from '@/lib/data';
import { fmtCurrency, fmtNumber, timeAgo } from '@/lib/format';
import { Avatar, Badge, Callout, Drawer, EmptyState, KV, PageHeader, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { DataTable } from '@/components/DataTable';
import type { Column } from '@/components/DataTable';

const roleTabs: Array<{ id: 'ALL' | Role; label: string }> = [
  { id: 'ALL', label: 'All roles' },
  { id: 'USER', label: 'Users' },
  { id: 'ADMIN', label: 'Admins' },
  { id: 'SUPPORT', label: 'Support' },
];

const planLabel: Record<Plan, string> = { FREE: 'Free', PREMIUM: 'Premium', PREMIUM_PLUS: 'Premium+' };
const planTone: Record<Plan, 'neutral' | 'rose' | 'violet'> = { FREE: 'neutral', PREMIUM: 'rose', PREMIUM_PLUS: 'violet' };

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'ALL' | Role>('ALL');
  const [status, setStatus] = useState('ALL');
  const [plan, setPlan] = useState('ALL');
  const [active, setActive] = useState<User | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return users.filter((user) => {
      if (role !== 'ALL' && user.role !== role) return false;
      if (status !== 'ALL' && user.status !== status) return false;
      if (plan !== 'ALL' && user.plan !== plan) return false;
      if (!needle) return true;
      return (
        user.name.toLowerCase().includes(needle) ||
        user.email.toLowerCase().includes(needle) ||
        user.country.toLowerCase().includes(needle)
      );
    });
  }, [search, role, status, plan]);

  const columns: Array<Column<User>> = [
    {
      key: 'user',
      header: 'User',
      sortValue: (user) => user.name,
      render: (user) => (
        <div className="table-user">
          <Avatar name={user.name} size="sm" online={user.status === 'ACTIVE' && user.lastActive > '2026-12-17T10:00:00Z'} />
          <div className="table-user-copy">
            <span className="u-name">{user.name}</span>
            <span className="u-mail">{user.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      sortValue: (user) => user.role,
      render: (user) => (
        <Badge tone={user.role === 'ADMIN' ? 'violet' : user.role === 'SUPPORT' ? 'info' : 'neutral'}>{user.role}</Badge>
      ),
    },
    {
      key: 'plan',
      header: 'Plan',
      sortValue: (user) => user.plan,
      render: (user) => <Badge tone={planTone[user.plan]}>{planLabel[user.plan]}</Badge>,
    },
    {
      key: 'collections',
      header: 'Collections',
      align: 'right',
      sortValue: (user) => user.collections,
      render: (user) => <span className="num">{user.collections}</span>,
    },
    {
      key: 'memories',
      header: 'Memories',
      align: 'right',
      sortValue: (user) => user.memories,
      render: (user) => <span className="num">{fmtNumber(user.memories)}</span>,
    },
    {
      key: 'aiSpend',
      header: 'AI spend',
      align: 'right',
      sortValue: (user) => user.aiSpend,
      render: (user) => <span className="num">{fmtCurrency(user.aiSpend)}</span>,
    },
    {
      key: 'lastActive',
      header: 'Last active',
      sortValue: (user) => user.lastActive,
      render: (user) => <span className="muted">{timeAgo(user.lastActive)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (user) => user.status,
      render: (user) => (
        <Badge
          tone={user.status === 'ACTIVE' ? 'success' : user.status === 'INVITED' ? 'info' : 'danger'}
          dot
        >
          {user.status}
        </Badge>
      ),
    },
  ];

  const activeCount = users.filter((user) => user.status === 'ACTIVE').length;

  return (
    <>
      <PageHeader
        kicker="People"
        title="Users"
        sub="Accounts, plans, roles, and usage. 18 accounts in this view of a 12,847-account platform."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="download" size={15} />
              Export CSV
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setInviteOpen(true)}>
              <Icon name="plus" size={15} />
              Invite admin
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal">
          <div className="stat-top">
            <span className="stat-label">Accounts in view</span>
            <span className="stat-icon">
              <Icon name="users" size={17} />
            </span>
          </div>
          <div className="stat-value">{users.length}</div>
          <div className="stat-meta">4 countries represented</div>
        </div>
        <div className="card stat reveal reveal-1">
          <div className="stat-top">
            <span className="stat-label">Active</span>
            <span className="stat-icon is-success">
              <Icon name="check" size={17} />
            </span>
          </div>
          <div className="stat-value">{activeCount}</div>
          <div className="stat-meta">Seen in the last 7 days</div>
        </div>
        <div className="card stat reveal reveal-2">
          <div className="stat-top">
            <span className="stat-label">Pending invites</span>
            <span className="stat-icon is-info">
              <Icon name="mail" size={17} />
            </span>
          </div>
          <div className="stat-value">{users.filter((user) => user.status === 'INVITED').length}</div>
          <div className="stat-meta">No collection yet</div>
        </div>
        <div className="card stat reveal reveal-3">
          <div className="stat-top">
            <span className="stat-label">Suspended</span>
            <span className="stat-icon is-violet">
              <Icon name="ban" size={17} />
            </span>
          </div>
          <div className="stat-value">{users.filter((user) => user.status === 'SUSPENDED').length}</div>
          <div className="stat-meta">Requires review before reinstating</div>
        </div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, or country…" />
        <div className="chips">
          {roleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip${role === tab.id ? ' is-on' : ''}`}
              onClick={() => setRole(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <select className="select" value={plan} onChange={(event) => setPlan(event.target.value)} aria-label="Filter by plan">
          <option value="ALL">All plans</option>
          <option value="FREE">Free</option>
          <option value="PREMIUM">Premium</option>
          <option value="PREMIUM_PLUS">Premium+</option>
        </select>
        <select className="select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
          <option value="ALL">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="INVITED">Invited</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState title="No accounts match those filters" body="Clear the search or choose a different role and plan." />
        </div>
      ) : (
        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(user) => user.id}
          selectable
          pageSize={10}
          initialSortKey="lastActive"
          onRowClick={(user) => setActive(user)}
          selectionActions={(selected) => (
            <>
              <button type="button" className="btn btn-sm btn-outline">
                <Icon name="mail" size={13} /> Email
              </button>
              <button type="button" className="btn btn-sm btn-danger">
                <Icon name="ban" size={13} /> Suspend
              </button>
            </>
          )}
        />
      )}

      <div className="callout callout-info" style={{ marginTop: 18 }}>
        <Icon name="shield" size={16} />
        <div>
          Reading a private memory, impersonating an account, and changing a role are all written to the audit log
          with the actor, IP, and before/after values.
        </div>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active ? active.name : 'User'}
        subtitle={active ? `${active.email} · ${active.role} · ${planLabel[active.plan]}` : undefined}
        footer={
          active ? (
            <>
              <button type="button" className="btn btn-outline">
                <Icon name="edit" size={14} /> Edit
              </button>
              <Link href={`/users/${active.id}`} className="btn btn-primary">
                Open full profile <Icon name="chevronRight" size={14} />
              </Link>
            </>
          ) : null
        }
      >
        {active ? (
          <>
            <div className="row" style={{ marginBottom: 18 }}>
              <Avatar name={active.name} size="lg" />
              <div>
                <div className="row" style={{ gap: 6 }}>
                  <Badge tone={active.status === 'ACTIVE' ? 'success' : active.status === 'INVITED' ? 'info' : 'danger'} dot>
                    {active.status}
                  </Badge>
                  <Badge tone={active.role === 'ADMIN' ? 'violet' : active.role === 'SUPPORT' ? 'info' : 'neutral'}>
                    {active.role}
                  </Badge>
                  <Badge tone={planTone[active.plan]}>{planLabel[active.plan]}</Badge>
                </div>
                <div className="muted" style={{ marginTop: 6, fontSize: 12.5 }}>
                  {active.country} · {active.timezone}
                </div>
              </div>
            </div>

            <div className="drawer-section">
              <h4>Usage</h4>
              <div className="grid cols-3">
                <div>
                  <div className="stat-label">Collections</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem', marginTop: 4 }}>{active.collections}</div>
                </div>
                <div>
                  <div className="stat-label">Memories</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem', marginTop: 4 }}>{fmtNumber(active.memories)}</div>
                </div>
                <div>
                  <div className="stat-label">AI spend</div>
                  <div className="stat-value" style={{ fontSize: '1.3rem', marginTop: 4 }}>{fmtCurrency(active.aiSpend)}</div>
                </div>
              </div>
            </div>

            <div className="drawer-section">
              <h4>Account</h4>
              <KV
                rows={[
                  { key: 'Clerk ID', value: <span className="mono">{active.clerkId}</span> },
                  { key: 'Joined', value: active.joinedAt.slice(0, 10) },
                  { key: 'Last active', value: timeAgo(active.lastActive) },
                  { key: 'Imports', value: active.imports },
                  { key: 'Storage', value: `${fmtNumber(active.storageMb)} MB` },
                ]}
              />
            </div>

            <div className="drawer-section">
              <h4>Preferences</h4>
              <KV
                rows={[
                  { key: 'AI tone', value: active.tone },
                  { key: 'Default visibility', value: active.defaultVisibility },
                  { key: 'Weekly digest', value: active.emailDigest ? 'On' : 'Off' },
                  { key: 'Push notifications', value: active.pushEnabled ? 'On' : 'Off' },
                ]}
              />
            </div>

            <div className="drawer-section">
              <Callout tone="warn" icon="alert">
                Suspending this account does not delete content. Collections owned by this user stay readable by
                members, and private memories remain hidden.
              </Callout>
            </div>
          </>
        ) : null}
      </Drawer>

      <Drawer
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite an admin"
        subtitle="Frontend only. No request is sent from this prototype."
        footer={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setInviteOpen(false)}>
              <Icon name="mail" size={14} /> Send invite
            </button>
          </>
        }
      >
        <div className="stack" style={{ gap: 16 }}>
          <label className="field">
            <span className="field-label">Work email</span>
            <input className="input" placeholder="name@memoryos.app" />
          </label>
          <label className="field">
            <span className="field-label">Role</span>
            <select className="select" defaultValue="ADMIN" style={{ width: '100%' }}>
              <option value="ADMIN">Admin</option>
              <option value="SUPPORT">Support</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Note</span>
            <textarea className="input textarea" placeholder="Optional context for the audit log…" />
          </label>
          <Callout tone="info" icon="shield">
            Admin invites require a second approver in production. This prototype does not enforce that step.
          </Callout>
        </div>
      </Drawer>
    </>
  );
}
