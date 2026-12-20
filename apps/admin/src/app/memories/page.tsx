'use client';

import { useMemo, useState } from 'react';
import { collections, memories } from '@/lib/data';
import type { MemoryRow } from '@/lib/data';
import { fmtDate } from '@/lib/format';
import { Avatar, Badge, Callout, Drawer, KV, PageHeader, Progress, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { DataTable } from '@/components/DataTable';
import type { Column } from '@/components/DataTable';

const sourceFilters = [
  { id: 'ALL', label: 'All sources' },
  { id: 'AI', label: 'AI extracted' },
  { id: 'MANUAL', label: 'Manual' },
];

export default function MemoriesPage() {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('ALL');
  const [visibility, setVisibility] = useState('ALL');
  const [collectionId, setCollectionId] = useState('ALL');
  const [active, setActive] = useState<MemoryRow | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return memories.filter((memory) => {
      if (source !== 'ALL' && memory.source !== source) return false;
      if (visibility !== 'ALL' && memory.visibility !== visibility) return false;
      if (collectionId !== 'ALL' && memory.collectionId !== collectionId) return false;
      if (!needle) return true;
      return (
        memory.title.toLowerCase().includes(needle) ||
        memory.excerpt.toLowerCase().includes(needle) ||
        memory.author.toLowerCase().includes(needle) ||
        memory.collectionTitle.toLowerCase().includes(needle)
      );
    });
  }, [search, source, visibility, collectionId]);

  const columns: Array<Column<MemoryRow>> = [
    {
      key: 'title',
      header: 'Memory',
      sortValue: (memory) => memory.title,
      render: (memory) => (
        <div style={{ minWidth: 240, maxWidth: 380 }}>
          <span className="u-name">{memory.title}</span>
          <span className="u-mail" style={{ whiteSpace: 'normal' }}>
            {memory.excerpt}
          </span>
        </div>
      ),
    },
    {
      key: 'collection',
      header: 'Collection',
      sortValue: (memory) => memory.collectionTitle,
      render: (memory) => <span style={{ fontSize: 12.5 }}>{memory.collectionTitle}</span>,
    },
    {
      key: 'author',
      header: 'Author',
      sortValue: (memory) => memory.author,
      render: (memory) => (
        <div className="row" style={{ gap: 6 }}>
          <Avatar name={memory.author} size="sm" />
          <span style={{ fontSize: 12.5 }}>{memory.author}</span>
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      sortValue: (memory) => memory.source,
      render: (memory) => <Badge tone={memory.source === 'AI' ? 'rose' : 'info'}>{memory.source}</Badge>,
    },
    {
      key: 'visibility',
      header: 'Visibility',
      sortValue: (memory) => memory.visibility,
      render: (memory) => (
        <Badge tone={memory.visibility === 'PRIVATE' ? 'neutral' : memory.visibility === 'LINK' ? 'warn' : 'info'}>
          {memory.visibility}
        </Badge>
      ),
    },
    {
      key: 'confidence',
      header: 'Confidence',
      width: '120px',
      sortValue: (memory) => memory.confidence,
      render: (memory) => (
        <div>
          <Progress value={memory.confidence} tone={memory.confidence < 80 ? 'warn' : 'rose'} />
          <span className="cell-sub">{memory.confidence}%</span>
        </div>
      ),
    },
    {
      key: 'media',
      header: 'Media',
      align: 'right',
      sortValue: (memory) => memory.media,
      render: (memory) => <span className="num">{memory.media}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      sortValue: (memory) => memory.date,
      render: (memory) => <span className="muted">{fmtDate(memory.date)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (memory) => memory.status,
      render: (memory) => (
        <Badge tone={memory.status === 'SAVED' ? 'success' : memory.status === 'FLAGGED' ? 'danger' : 'warn'}>
          {memory.status}
        </Badge>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Content"
        title="Memories"
        sub="AI-extracted and manually written memories. Private content is never rendered in this table."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="download" size={15} /> Export
            </button>
            <button type="button" className="btn btn-primary">
              <Icon name="plus" size={15} /> New memory
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal">
          <div className="stat-top"><span className="stat-label">Memories in view</span><span className="stat-icon"><Icon name="memories" size={17} /></span></div>
          <div className="stat-value">{memories.length}</div>
          <div className="stat-meta">184,209 platform-wide</div>
        </div>
        <div className="card stat reveal reveal-1">
          <div className="stat-top"><span className="stat-label">AI extracted</span><span className="stat-icon is-violet"><Icon name="sparkles" size={17} /></span></div>
          <div className="stat-value">{memories.filter((memory) => memory.source === 'AI').length}</div>
          <div className="stat-meta">64% of all memories</div>
        </div>
        <div className="card stat reveal reveal-2">
          <div className="stat-top"><span className="stat-label">Private</span><span className="stat-icon is-info"><Icon name="shield" size={17} /></span></div>
          <div className="stat-value">{memories.filter((memory) => memory.visibility === 'PRIVATE').length}</div>
          <div className="stat-meta">Only visible to the author</div>
        </div>
        <div className="card stat reveal reveal-3">
          <div className="stat-top"><span className="stat-label">Flagged</span><span className="stat-icon is-success"><Icon name="flag" size={17} /></span></div>
          <div className="stat-value">{memories.filter((memory) => memory.status === 'FLAGGED').length}</div>
          <div className="stat-meta">Open moderation items</div>
        </div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search titles, excerpts, authorsâ€¦" />
        <div className="chips">
          {sourceFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`chip${source === filter.id ? ' is-on' : ''}`}
              onClick={() => setSource(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <select className="select" value={visibility} onChange={(event) => setVisibility(event.target.value)} aria-label="Filter by visibility">
          <option value="ALL">Any visibility</option>
          <option value="PRIVATE">Private</option>
          <option value="SHARED">Shared</option>
          <option value="LINK">Link</option>
        </select>
        <select className="select" value={collectionId} onChange={(event) => setCollectionId(event.target.value)} aria-label="Filter by collection">
          <option value="ALL">All collections</option>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>{collection.title}</option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(memory) => memory.id}
        pageSize={8}
        initialSortKey="date"
        selectable
        onRowClick={(memory) => setActive(memory)}
        selectionActions={() => (
          <>
            <button type="button" className="btn btn-sm btn-outline">
              <Icon name="shield" size={13} /> Make private
            </button>
            <button type="button" className="btn btn-sm btn-danger">
              <Icon name="trash" size={13} /> Delete
            </button>
          </>
        )}
      />

      <div className="callout callout-rose" style={{ marginTop: 18 }}>
        <Icon name="shield" size={16} />
        <div>
          <strong>Need-to-know:</strong> the admin table shows excerpts, not full narratives. Opening a private
          memory in the app is a separate, audited action.
        </div>
      </div>

      <Drawer
        open={!!active}
        onClose={() => setActive(null)}
        title={active?.title ?? 'Memory'}
        subtitle={active ? `${active.collectionTitle} Â· ${active.source} Â· ${fmtDate(active.date)}` : undefined}
        wide
        footer={
          <>
            <button type="button" className="btn btn-outline"><Icon name="flag" size={14} /> Flag</button>
            <button type="button" className="btn btn-outline"><Icon name="eye" size={14} /> Open in app</button>
            <button type="button" className="btn btn-danger" onClick={() => setActive(null)}><Icon name="trash" size={14} /> Delete</button>
          </>
        }
      >
        {active ? (
          <>
            <div className="row row-wrap" style={{ gap: 8, marginBottom: 16 }}>
              <Badge tone={active.source === 'AI' ? 'rose' : 'info'}>{active.source}</Badge>
              <Badge tone={active.visibility === 'PRIVATE' ? 'neutral' : 'info'}>{active.visibility}</Badge>
              <Badge tone={active.status === 'FLAGGED' ? 'danger' : 'success'}>{active.status}</Badge>
              <span className="tag">confidence {active.confidence}%</span>
              <span className="tag">{active.media} media</span>
            </div>

            <div className="drawer-section">
              <h4>Excerpt</h4>
              <p style={{ fontSize: 14, lineHeight: 1.7 }}>{active.excerpt}</p>
              <p className="muted" style={{ fontSize: 13 }}>
                This is the reviewed excerpt stored with the memory. The full narrative and media are not exposed to
                the admin surface.
              </p>
            </div>

            <div className="drawer-section">
              <h4>Evidence</h4>
              <div className="card" style={{ boxShadow: 'none' }}>
                <div className="card-body" style={{ padding: 14 }}>
                  <div className="timeline">
                    <div className="timeline-item">
                      <span className="timeline-dot is-active"><Icon name="comment" size={10} /></span>
                      <div className="timeline-body">
                        <strong>Message 4,182</strong>
                        <div className="muted" style={{ fontSize: 12.5 }}>â€œyou remember that place near the station?â€</div>
                        <div className="timeline-meta">2024-03-14 21:08</div>
                      </div>
                    </div>
                    <div className="timeline-item">
                      <span className="timeline-dot is-active"><Icon name="comment" size={10} /></span>
                      <div className="timeline-body">
                        <strong>Message 4,187</strong>
                        <div className="muted" style={{ fontSize: 12.5 }}>â€œwe missed the last train and walked homeâ€</div>
                        <div className="timeline-meta">2024-03-14 21:22</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="drawer-section">
              <h4>Metadata</h4>
              <KV
                rows={[
                  { key: 'Collection', value: active.collectionTitle },
                  { key: 'Author', value: active.author },
                  { key: 'Memory date', value: fmtDate(active.date) },
                  { key: 'ID', value: <span className="mono">{active.id}</span> },
                  { key: 'Visibility', value: active.visibility },
                ]}
              />
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}

