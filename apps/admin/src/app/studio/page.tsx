'use client';

import { useState } from 'react';
import { creations, templates, themes } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Badge, Callout, EmptyState, PageHeader, Tabs } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';

export default function StudioPage() {
  const [tab, setTab] = useState('templates');
  const [category, setCategory] = useState('ALL');

  const categories = ['ALL', ...Array.from(new Set(templates.map((template) => template.category)))];
  const visibleTemplates = templates.filter((template) => category === 'ALL' || template.category === category);

  return (
    <>
      <PageHeader
        kicker="Content"
        title="Studio"
        sub="Templates, themes, and generated creations. Premium pricing is stored but billing does not enforce it yet."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="image" size={15} /> Asset library
            </button>
            <button type="button" className="btn btn-primary">
              <Icon name="plus" size={15} /> New template
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Templates</span><span className="stat-icon"><Icon name="studio" size={17} /></span></div><div className="stat-value">{templates.length}</div><div className="stat-meta">{templates.filter((template) => template.status === 'LIVE').length} live</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Renders</span><span className="stat-icon is-violet"><Icon name="image" size={17} /></span></div><div className="stat-value">{fmtNumber(templates.reduce((sum, template) => sum + template.uses, 0))}</div><div className="stat-meta">All-time template uses</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Premium templates</span><span className="stat-icon is-info"><Icon name="sparkles" size={17} /></span></div><div className="stat-value">{templates.filter((template) => template.premium).length}</div><div className="stat-meta">Priced but not gated</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Creations today</span><span className="stat-icon is-success"><Icon name="download" size={17} /></span></div><div className="stat-value">{creations.filter((row) => row.createdAt > '2026-12-17T00:00:00Z').length}</div><div className="stat-meta">{creations.filter((row) => row.status === 'FAILED').length} failed in view</div></div>
      </div>

      <div className="card reveal reveal-1" style={{ padding: 20 }}>
        <Tabs
          tabs={[
            { id: 'templates', label: 'Templates', count: templates.length },
            { id: 'themes', label: 'Themes', count: themes.length },
            { id: 'creations', label: 'Creations', count: creations.length },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === 'templates' ? (
          <>
            <div className="chips" style={{ marginBottom: 16 }}>
              {categories.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  className={`chip${category === entry ? ' is-on' : ''}`}
                  onClick={() => setCategory(entry)}
                >
                  {entry === 'ALL' ? 'All formats' : entry}
                </button>
              ))}
            </div>
            <div className="template-grid">
              {visibleTemplates.map((template, index) => (
                <article className={`card template-card is-hover reveal reveal-${(index % 4) + 1}`} key={template.id}>
                  <div className={`template-art is-${template.art}`}>
                    <span>{template.name}</span>
                  </div>
                  <div className="template-body">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <span className="template-name">{template.name}</span>
                      <Badge tone={template.premium ? 'violet' : 'success'}>{template.premium ? `$${template.price}` : 'Free'}</Badge>
                    </div>
                    <div className="template-meta">
                      <span>{template.category}</span>
                      <span>·</span>
                      <span>{template.theme}</span>
                      <span className="spacer" />
                      <Badge tone={template.status === 'LIVE' ? 'success' : template.status === 'DRAFT' ? 'warn' : 'neutral'}>
                        {template.status}
                      </Badge>
                    </div>
                    <div className="divider" style={{ margin: '12px 0' }} />
                    <div className="row" style={{ justifyContent: 'space-between', fontSize: 11.5 }}>
                      <span className="muted">{fmtNumber(template.uses)} uses</span>
                      <button type="button" className="link-more">
                        Edit <Icon name="chevronRight" size={12} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : null}

        {tab === 'themes' ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Theme</th>
                  <th>Palette</th>
                  <th className="is-numeric">Uses</th>
                  <th>Status</th>
                  <th style={{ width: 100 }} />
                </tr>
              </thead>
              <tbody>
                {themes.map((theme) => (
                  <tr key={theme.id}>
                    <td className="cell-strong">{theme.name}</td>
                    <td>
                      <span className="swatch-row">
                        {theme.colors.map((color) => (
                          <span className="swatch" key={color} style={{ background: color }} title={color} />
                        ))}
                      </span>
                    </td>
                    <td className="is-numeric">{fmtNumber(theme.uses)}</td>
                    <td>
                      <Badge tone={theme.status === 'LIVE' ? 'success' : 'warn'} dot>{theme.status}</Badge>
                    </td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost">Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === 'creations' ? (
          creations.length === 0 ? (
            <EmptyState title="No creations yet" body="Generated Studio assets will appear here." icon="studio" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Creation</th>
                    <th>User</th>
                    <th>Template</th>
                    <th>Status</th>
                    <th className="is-numeric">Size</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {creations.map((creation) => (
                    <tr key={creation.id}>
                      <td className="mono">{creation.id}</td>
                      <td>{creation.user}</td>
                      <td className="cell-strong">{creation.template}</td>
                      <td>
                        <Badge
                          tone={creation.status === 'READY' ? 'success' : creation.status === 'FAILED' ? 'danger' : 'info'}
                          dot
                        >
                          {creation.status}
                        </Badge>
                      </td>
                      <td className="is-numeric">{creation.sizeMb > 0 ? `${creation.sizeMb} MB` : '—'}</td>
                      <td className="muted">{timeAgo(creation.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </div>

      <div className="callout callout-warn" style={{ marginTop: 18 }}>
        <Icon name="alert" size={16} />
        <div>
          Premium template prices are stored on the row but no billing check reads them. Treat every template as
          accessible until entitlements are enforced.
        </div>
      </div>
    </>
  );
}
