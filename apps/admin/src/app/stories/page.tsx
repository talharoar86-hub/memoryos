'use client';

import { useMemo, useState } from 'react';
import { stories } from '@/lib/data';
import type { StoryRow } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Badge, Callout, Drawer, EmptyState, KV, PageHeader, Progress, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { DataTable } from '@/components/DataTable';
import type { Column } from '@/components/DataTable';

const chapterNames = ['The beginning', 'First home', 'The long way', 'Ordinary days', 'What we kept', 'After the rain', 'Every version', 'Still here'];

const statusFilters = [
  { id: 'ALL', label: 'All' },
  { id: 'READY', label: 'Ready' },
  { id: 'GENERATING', label: 'Generating' },
  { id: 'PARTIAL', label: 'Partial' },
  { id: 'FAILED', label: 'Failed' },
];

export default function StoriesPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [active, setActive] = useState<StoryRow | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return stories.filter((story) => {
      if (status !== 'ALL' && story.status !== status) return false;
      if (!needle) return true;
      return story.title.toLowerCase().includes(needle) || story.collectionTitle.toLowerCase().includes(needle);
    });
  }, [search, status]);

  const columns: Array<Column<StoryRow>> = [
    {
      key: 'title',
      header: 'Story',
      sortValue: (story) => story.title,
      render: (story) => (
        <div style={{ minWidth: 220 }}>
          <span className="u-name">{story.title}</span>
          <span className="u-mail">{story.collectionTitle}</span>
        </div>
      ),
    },
    {
      key: 'style',
      header: 'Style',
      sortValue: (story) => story.style,
      render: (story) => <Badge tone="rose">{story.style}</Badge>,
    },
    {
      key: 'chapters',
      header: 'Chapters',
      align: 'right',
      sortValue: (story) => story.chapters,
      render: (story) => <span className="num">{story.chapters}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (story) => story.status,
      render: (story) => (
        <Badge
          tone={story.status === 'FAILED' ? 'danger' : story.status === 'READY' ? 'success' : story.status === 'PARTIAL' ? 'warn' : 'info'}
          dot
        >
          {story.status}
        </Badge>
      ),
    },
    {
      key: 'publication',
      header: 'Publication',
      sortValue: (story) => story.publication,
      render: (story) => (
        <Badge tone={story.publication === 'CURRENT' ? 'violet' : story.publication === 'ARCHIVED' ? 'neutral' : 'outline'}>
          {story.publication}
        </Badge>
      ),
    },
    {
      key: 'versions',
      header: 'Versions',
      align: 'right',
      sortValue: (story) => story.versions,
      render: (story) => <span className="num">{story.versions}</span>,
    },
    {
      key: 'words',
      header: 'Words',
      align: 'right',
      sortValue: (story) => story.words,
      render: (story) => <span className="num">{story.words > 0 ? fmtNumber(story.words) : '—'}</span>,
    },
    {
      key: 'updatedAt',
      header: 'Updated',
      sortValue: (story) => story.updatedAt,
      render: (story) => <span className="muted">{timeAgo(story.updatedAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Content"
        title="Stories"
        sub="Generated narratives, drafts, versions, and publication state across every collection."
        actions={
          <button type="button" className="btn btn-primary">
            <Icon name="sparkles" size={15} /> Generate story
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal"><div className="stat-top"><span className="stat-label">Stories in view</span><span className="stat-icon"><Icon name="stories" size={17} /></span></div><div className="stat-value">{stories.length}</div><div className="stat-meta">6 published, 3 drafts</div></div>
        <div className="card stat reveal reveal-1"><div className="stat-top"><span className="stat-label">Chapters written</span><span className="stat-icon is-violet"><Icon name="edit" size={17} /></span></div><div className="stat-value">{stories.reduce((sum, story) => sum + story.chapters, 0)}</div><div className="stat-meta">Across all stories</div></div>
        <div className="card stat reveal reveal-2"><div className="stat-top"><span className="stat-label">Words generated</span><span className="stat-icon is-info"><Icon name="comment" size={17} /></span></div><div className="stat-value">{fmtNumber(stories.reduce((sum, story) => sum + story.words, 0))}</div><div className="stat-meta">Narrative text only</div></div>
        <div className="card stat reveal reveal-3"><div className="stat-top"><span className="stat-label">Failed</span><span className="stat-icon is-success"><Icon name="alert" size={17} /></span></div><div className="stat-value">{stories.filter((story) => story.status === 'FAILED').length}</div><div className="stat-meta">Needs regeneration</div></div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search stories or collections…" />
        <div className="chips">
          {statusFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`chip${status === filter.id ? ' is-on' : ''}`}
              onClick={() => setStatus(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(story) => story.id}
        pageSize={8}
        initialSortKey="updatedAt"
        onRowClick={(story) => setActive(story)}
        emptyTitle="No stories match those filters"
        emptyBody="Try another status or clear the search."
      />

      <div className="callout callout-info" style={{ marginTop: 18 }}>
        <Icon name="stories" size={16} />
        <div>
          Publishing inside a lineage replaces the current draft. Archiving keeps the version readable but removes it
          from the collection home.
        </div>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.title ?? 'Story'}
        subtitle={active ? `${active.collectionTitle} · ${active.style} · v${active.versions}` : undefined}
        wide
        footer={
          <>
            <button type="button" className="btn btn-outline"><Icon name="edit" size={14} /> Open editor</button>
            <button type="button" className="btn btn-outline"><Icon name="refresh" size={14} /> Regenerate</button>
            <button type="button" className="btn btn-primary"><Icon name="check" size={14} /> Publish</button>
          </>
        }
      >
        {active ? (
          <>
            <div className="row row-wrap" style={{ gap: 8, marginBottom: 16 }}>
              <Badge tone={active.status === 'READY' ? 'success' : active.status === 'FAILED' ? 'danger' : 'warn'} dot>{active.status}</Badge>
              <Badge tone="violet">{active.publication}</Badge>
              <span className="tag">{active.chapters} chapters</span>
              <span className="tag">{fmtNumber(active.words)} words</span>
            </div>

            <div className="drawer-section">
              <h4>Chapters</h4>
              {active.chapters === 0 ? (
                <EmptyState title="No chapters yet" body="Generation has not produced chapters for this story." icon="stories" />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Chapter</th>
                        <th className="is-numeric">Words</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chapterNames.slice(0, active.chapters).map((name, index) => (
                        <tr key={name}>
                          <td className="muted">{index + 1}</td>
                          <td className="cell-strong">{name}</td>
                          <td className="is-numeric">{active.words > 0 ? Math.round(active.words / active.chapters) + (index % 3) * 40 : '—'}</td>
                          <td><Badge tone={index === active.chapters - 1 && active.status === 'PARTIAL' ? 'warn' : 'success'}>{index === active.chapters - 1 && active.status === 'PARTIAL' ? 'PARTIAL' : 'READY'}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="drawer-section">
              <h4>Version history</h4>
              <div className="timeline">
                {Array.from({ length: active.versions }, (_, index) => (
                  <div className="timeline-item" key={index}>
                    <span className={`timeline-dot ${index === 0 ? 'is-on' : 'is-active'}`}>
                      <Icon name="check" size={10} />
                    </span>
                    <div className="timeline-body">
                      <strong>Version {active.versions - index}</strong>
                      <div className="timeline-meta">
                        {index === 0 ? 'Current' : `${index * 3 + 2} days ago`} ·{' '}
                        {index === 0 ? 'published' : 'superseded'}
                      </div>
                    </div>
                  </div>
                ))}
                {active.versions > 0 ? (
                  <div className="timeline-item">
                    <span className="timeline-dot"><Icon name="plus" size={10} /></span>
                    <div className="timeline-body">
                      <strong>New draft</strong>
                      <div className="timeline-meta">Created from current when editing</div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="drawer-section">
              <h4>Metadata</h4>
              <KV
                rows={[
                  { key: 'Collection', value: active.collectionTitle },
                  { key: 'Style', value: active.style },
                  { key: 'Story ID', value: <span className="mono">{active.id}</span> },
                  { key: 'Updated', value: timeAgo(active.updatedAt) },
                  { key: 'Publication', value: active.publication },
                ]}
              />
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}
