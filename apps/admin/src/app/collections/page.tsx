'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collections } from '@/lib/data';
import type { Collection } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Avatar, Badge, PageHeader, Progress, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { DataTable } from '@/components/DataTable';
import type { Column } from '@/components/DataTable';

const visibilityFilters = [
  { id: 'ALL', label: 'All' },
  { id: 'PRIVATE', label: 'Private' },
  { id: 'SHARED', label: 'Shared' },
  { id: 'LINK', label: 'Link' },
];

export default function CollectionsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState('ALL');
  const [category, setCategory] = useState('ALL');

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return collections.filter((collection) => {
      if (visibility !== 'ALL' && collection.visibility !== visibility) return false;
      if (category !== 'ALL' && collection.category !== category) return false;
      if (!needle) return true;
      return (
        collection.title.toLowerCase().includes(needle) ||
        collection.ownerName.toLowerCase().includes(needle) ||
        collection.category.toLowerCase().includes(needle)
      );
    });
  }, [search, visibility, category]);

  const totalMemories = collections.reduce((sum, collection) => sum + collection.memories, 0);
  const totalMembers = collections.reduce((sum, collection) => sum + collection.members, 0);
  const avgHealth = Math.round(collections.reduce((sum, collection) => sum + collection.health, 0) / collections.length);

  const columns: Array<Column<Collection>> = [
    {
      key: 'title',
      header: 'Collection',
      sortValue: (collection) => collection.title,
      render: (collection) => (
        <div className="table-user">
          <span
            className={`template-art ${collection.cover}`}
            style={{ width: 34, height: 34, borderRadius: 10, fontSize: 12, flex: '0 0 auto' }}
          >
            {collection.title.slice(0, 1)}
          </span>
          <div className="table-user-copy">
            <span className="u-name">{collection.title}</span>
            <span className="u-mail">
              {collection.category} · since {collection.anniversary.slice(0, 4)}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      sortValue: (collection) => collection.ownerName,
      render: (collection) => (
        <div className="row" style={{ gap: 7 }}>
          <Avatar name={collection.ownerName} size="sm" />
          <span style={{ fontSize: 12.5 }}>{collection.ownerName}</span>
        </div>
      ),
    },
    {
      key: 'members',
      header: 'Members',
      align: 'right',
      sortValue: (collection) => collection.members,
      render: (collection) => <span className="num">{collection.members}</span>,
    },
    {
      key: 'memories',
      header: 'Memories',
      align: 'right',
      sortValue: (collection) => collection.memories,
      render: (collection) => <span className="num">{fmtNumber(collection.memories)}</span>,
    },
    {
      key: 'stories',
      header: 'Stories',
      align: 'right',
      sortValue: (collection) => collection.stories,
      render: (collection) => <span className="num">{collection.stories}</span>,
    },
    {
      key: 'imports',
      header: 'Imports',
      align: 'right',
      sortValue: (collection) => collection.imports,
      render: (collection) => <span className="num">{collection.imports}</span>,
    },
    {
      key: 'health',
      header: 'Health',
      width: '140px',
      sortValue: (collection) => collection.health,
      render: (collection) => (
        <div>
          <Progress
            value={collection.health}
            tone={collection.health < 50 ? 'danger' : collection.health < 75 ? 'warn' : 'success'}
          />
          <span className="cell-sub">{collection.health}%</span>
        </div>
      ),
    },
    {
      key: 'visibility',
      header: 'Visibility',
      sortValue: (collection) => collection.visibility,
      render: (collection) => (
        <Badge tone={collection.visibility === 'PRIVATE' ? 'neutral' : collection.visibility === 'LINK' ? 'warn' : 'info'}>
          {collection.visibility}
        </Badge>
      ),
    },
    {
      key: 'lastActivity',
      header: 'Last activity',
      sortValue: (collection) => collection.lastActivity,
      render: (collection) => <span className="muted">{timeAgo(collection.lastActivity)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        kicker="People"
        title="Collections"
        sub="Every relationship space. Health combines activity, import success, and member engagement."
        actions={
          <button type="button" className="btn btn-outline">
            <Icon name="download" size={15} />
            Export
          </button>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal">
          <div className="stat-top"><span className="stat-label">Collections in view</span><span className="stat-icon"><Icon name="collections" size={17} /></span></div>
          <div className="stat-value">{collections.length}</div>
          <div className="stat-meta">3,912 platform-wide</div>
        </div>
        <div className="card stat reveal reveal-1">
          <div className="stat-top"><span className="stat-label">Members</span><span className="stat-icon is-info"><Icon name="users" size={17} /></span></div>
          <div className="stat-value">{totalMembers}</div>
          <div className="stat-meta">Across these collections</div>
        </div>
        <div className="card stat reveal reveal-2">
          <div className="stat-top"><span className="stat-label">Memories</span><span className="stat-icon is-violet"><Icon name="memories" size={17} /></span></div>
          <div className="stat-value">{fmtNumber(totalMemories)}</div>
          <div className="stat-meta">AI and manual combined</div>
        </div>
        <div className="card stat reveal reveal-3">
          <div className="stat-top"><span className="stat-label">Average health</span><span className="stat-icon is-success"><Icon name="activity" size={17} /></span></div>
          <div className="stat-value">{avgHealth}%</div>
          <div className="stat-meta">Below 50% needs attention</div>
        </div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search collections or owners…" />
        <div className="chips">
          {visibilityFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`chip${visibility === filter.id ? ' is-on' : ''}`}
              onClick={() => setVisibility(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <span className="spacer" />
        <select className="select" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
          <option value="ALL">All categories</option>
          <option value="Couple">Couple</option>
          <option value="Family">Family</option>
          <option value="Friends">Friends</option>
          <option value="Archive">Archive</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        rowKey={(collection) => collection.id}
        pageSize={8}
        initialSortKey="health"
        initialSortDir="asc"
        onRowClick={(collection) => {
          router.push(`/collections/${collection.id}`);
        }}
        emptyTitle="No collections match those filters"
        emptyBody="Try a different owner name, visibility, or category."
      />

      <div className="callout callout-warn" style={{ marginTop: 18 }}>
        <Icon name="alert" size={16} />
        <div>
          Collections with health under <strong>50%</strong> usually have a failed import and no recent member
          activity. Open the collection to inspect the import history before contacting the owner.
        </div>
      </div>
    </>
  );
}
