'use client';

import { useState } from 'react';
import { flags as seedFlags, roleMatrix, users } from '@/lib/data';
import { fmtDateTime } from '@/lib/format';
import { Avatar, Badge, Callout, KV, PageHeader, Tabs, Toggle } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

const integrations = [
  { name: 'Clerk', detail: 'Identity and session verification', status: 'CONNECTED', note: 'Publishable and secret keys present', logo: 'CL' },
  { name: 'Google Gemini', detail: 'Import candidates, stories, Wrapped', status: 'CONNECTED', note: 'gemini-3.5-flash · key ends 4f21', logo: 'GE' },
  { name: 'Postgres', detail: 'Primary database via Drizzle', status: 'CONNECTED', note: '42ms median query time', logo: 'PG' },
  { name: 'Stripe', detail: 'Web subscriptions and invoices', status: 'NOT_CONNECTED', note: 'Billing routes return a hardcoded free plan', logo: 'ST' },
  { name: 'RevenueCat', detail: 'Mobile subscriptions', status: 'NOT_CONNECTED', note: 'No mobile purchase flow yet', logo: 'RC' },
  { name: 'Resend', detail: 'Transactional email', status: 'NOT_CONNECTED', note: 'Email service is a console mock', logo: 'RE' },
  { name: 'Expo Push', detail: 'Mobile push delivery', status: 'NOT_CONNECTED', note: 'Push service is a stub', logo: 'EX' },
];

export default function SettingsPage() {
  const [tab, setTab] = useState('general');
  const [flags, setFlags] = useState(seedFlags);

  const toggleFlag = (id: string) => {
    setFlags((previous) => previous.map((flag) => (flag.id === id ? { ...flag, enabled: !flag.enabled } : flag)));
  };

  return (
    <>
      <PageHeader
        kicker="System"
        title="Settings"
        sub="Workspace identity, feature flags, roles, and integration state. Changes are local to this prototype."
        actions={
          <button type="button" className="btn btn-primary">
            <Icon name="check" size={15} /> Save changes
          </button>
        }
      />

      <div className="card reveal" style={{ padding: 20 }}>
        <Tabs
          tabs={[
            { id: 'general', label: 'General' },
            { id: 'flags', label: 'Feature flags', count: flags.length },
            { id: 'roles', label: 'Roles' },
            { id: 'integrations', label: 'Integrations', count: integrations.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === 'general' ? (
          <div className="grid cols-2-1">
            <div className="stack">
              <div>
                <div className="card-title" style={{ marginBottom: 4 }}>Workspace</div>
                <div className="card-sub" style={{ marginBottom: 14 }}>Shown in the sidebar and on admin emails.</div>
                <div className="grid cols-2">
                  <label className="field">
                    <span className="field-label">Workspace name</span>
                    <input className="input" defaultValue="MemoryOS HQ" />
                  </label>
                  <label className="field">
                    <span className="field-label">Support email</span>
                    <input className="input" defaultValue="support@memoryos.app" />
                  </label>
                  <label className="field">
                    <span className="field-label">Environment</span>
                    <select className="select" defaultValue="production" style={{ width: '100%' }}>
                      <option value="production">Production</option>
                      <option value="staging">Staging</option>
                      <option value="development">Development</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Timezone</span>
                    <select className="select" defaultValue="Asia/Karachi" style={{ width: '100%' }}>
                      <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                      <option value="Europe/London">Europe/London (GMT)</option>
                      <option value="America/New_York">America/New_York (EST)</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Session timeout</span>
                    <select className="select" defaultValue="8h" style={{ width: '100%' }}>
                      <option value="1h">1 hour</option>
                      <option value="8h">8 hours</option>
                      <option value="24h">24 hours</option>
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Audit retention</span>
                    <select className="select" defaultValue="90d" style={{ width: '100%' }}>
                      <option value="30d">30 days</option>
                      <option value="90d">90 days</option>
                      <option value="1y">1 year</option>
                    </select>
                  </label>
                </div>
              </div>

              <div>
                <div className="card-title" style={{ marginBottom: 4 }}>Access policy</div>
                <div className="card-sub" style={{ marginBottom: 14 }}>These rules are documentation in the prototype.</div>
                <div className="kv">
                  <div className="kv-row"><span className="kv-key">Require second approver for role changes</span><span className="kv-val"><Toggle checked label="Require second approver" /></span></div>
                  <div className="kv-row"><span className="kv-key">Require reason for impersonation</span><span className="kv-val"><Toggle checked label="Require reason" /></span></div>
                  <div className="kv-row"><span className="kv-key">Allow private memory access</span><span className="kv-val"><Toggle checked={false} label="Allow private memory access" /></span></div>
                  <div className="kv-row"><span className="kv-key">IP allowlist for admins</span><span className="kv-val"><Toggle checked={false} label="IP allowlist" /></span></div>
                </div>
              </div>
            </div>

            <div className="stack">
              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-head" style={{ padding: '0 0 10px' }}>
                  <div className="card-title">Admin team</div>
                </div>
                {users
                  .filter((user) => user.role !== 'USER')
                  .map((user) => (
                    <div className="attention-item" key={user.id}>
                      <Avatar name={user.name} size="sm" />
                      <span className="attention-copy">
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </span>
                      <Badge tone={user.role === 'ADMIN' ? 'violet' : 'info'}>{user.role}</Badge>
                    </div>
                  ))}
                <div style={{ height: 10 }} />
                <button type="button" className="btn btn-outline" style={{ width: '100%' }}>
                  <Icon name="plus" size={14} /> Invite member
                </button>
              </div>

              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-head" style={{ padding: '0 0 10px' }}>
                  <div className="card-title">Danger zone</div>
                </div>
                <div className="stack" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-outline" style={{ justifyContent: 'flex-start' }}>
                    <Icon name="refresh" size={14} /> Clear edge cache
                  </button>
                  <button type="button" className="btn btn-outline" style={{ justifyContent: 'flex-start' }} disabled>
                    <Icon name="database" size={14} /> Rebuild search index
                  </button>
                  <button type="button" className="btn btn-danger" style={{ justifyContent: 'flex-start' }}>
                    <Icon name="trash" size={14} /> Delete workspace
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'flags' ? (
          <div>
            <Callout tone="info" icon="flag">
              Flags are evaluated per user in production. In this prototype they only change the switch state.
            </Callout>
            <div style={{ height: 14 }} />
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Flag</th>
                    <th>Description</th>
                    <th>Scope</th>
                    <th>Updated</th>
                    <th style={{ width: 70 }}>State</th>
                  </tr>
                </thead>
                <tbody>
                  {flags.map((flag) => (
                    <tr key={flag.id}>
                      <td className="mono">{flag.name}</td>
                      <td className="muted">{flag.description}</td>
                      <td><Badge tone="neutral">{flag.scope}</Badge></td>
                      <td className="muted">{fmtDateTime(flag.updatedAt)}</td>
                      <td>
                        <Toggle checked={flag.enabled} onChange={() => toggleFlag(flag.id)} label={flag.name} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {tab === 'roles' ? (
          <div>
            <div className="card-title" style={{ marginBottom: 4 }}>Capability matrix</div>
            <div className="card-sub" style={{ marginBottom: 14 }}>
              Owner is reserved for the platform team. Admin and Support are assignable today; role changes are audited.
            </div>
            <div className="table-wrap">
              <table className="table role-matrix">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th align="center">Owner</th>
                    <th align="center">Admin</th>
                    <th align="center">Support</th>
                    <th align="center">User</th>
                  </tr>
                </thead>
                <tbody>
                  {roleMatrix.map((row) => (
                    <tr key={row.capability}>
                      <td>{row.capability}</td>
                      {([row.OWNER, row.ADMIN, row.SUPPORT, row.USER] as boolean[]).map((allowed, index) => (
                        <td key={index} style={{ textAlign: 'center' }}>
                          {allowed ? (
                            <Icon name="check" size={15} className="check" style={{ color: 'var(--color-success)' }} />
                          ) : (
                            <Icon name="close" size={14} style={{ color: 'var(--color-gray-300)' }} />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ height: 16 }} />
            <Callout tone="warn" icon="alert">
              The database also has a collection-level role set: OWNER, EDITOR, CONTRIBUTOR, VIEWER. Those roles are
              separate from these admin roles.
            </Callout>
          </div>
        ) : null}

        {tab === 'integrations' ? (
          <div id="integrations">
            <div className="grid cols-2">
              {integrations.map((integration) => (
                <div className="card" style={{ boxShadow: 'none' }} key={integration.name}>
                  <div className="card-body">
                    <div className="row" style={{ gap: 12 }}>
                      <span className="integration-logo">{integration.logo}</span>
                      <div className="integration-copy">
                        <strong>{integration.name}</strong>
                        <span>{integration.detail}</span>
                      </div>
                      <Badge tone={integration.status === 'CONNECTED' ? 'success' : 'neutral'} dot>
                        {integration.status === 'CONNECTED' ? 'Connected' : 'Not connected'}
                      </Badge>
                    </div>
                    <div className="divider" />
                    <div className="row" style={{ justifyContent: 'space-between', fontSize: 12 }}>
                      <span className="muted">{integration.note}</span>
                      <button type="button" className="btn btn-sm btn-ghost">
                        {integration.status === 'CONNECTED' ? 'Manage' : 'Connect'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ height: 16 }} />
            <Callout tone="danger" icon="alert">
              Never paste production secrets into this page until the backend stores them in a managed secret store.
              This build has no persistence.
            </Callout>
          </div>
        ) : null}
      </div>

      <div className="card reveal reveal-2" style={{ marginTop: 20 }}>
        <div className="card-head">
          <div>
            <div className="card-title">Current configuration snapshot</div>
            <div className="card-sub">Read-only values from the running API</div>
          </div>
        </div>
        <div className="card-body">
          <KV
            rows={[
              { key: 'API base URL', value: <span className="mono">http://localhost:4000</span> },
              { key: 'Auth provider', value: 'Clerk' },
              { key: 'Storage provider', value: 'local filesystem' },
              { key: 'AI provider', value: 'gemini · gemini-3.5-flash' },
              { key: 'Queue', value: 'in-memory job-queue' },
              { key: 'Rate limiting', value: <Badge tone="danger">Not configured</Badge> },
            ]}
          />
        </div>
      </div>
    </>
  );
}
