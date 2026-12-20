'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { imports } from '@/lib/data';
import type { ImportRow, ImportStatus } from '@/lib/data';
import { fmtNumber, timeAgo } from '@/lib/format';
import { Avatar, Badge, Callout, PageHeader, Progress, SearchInput } from '@/components/ui';
import { Icon } from '@/components/ui/Icon';
import { DataTable } from '@/components/DataTable';
import type { Column } from '@/components/DataTable';

const statusFilters = [
  { id: 'ALL', label: 'All' },
  { id: 'PROCESSING', label: 'Processing' },
  { id: 'CANDIDATES_READY', label: 'Awaiting review' },
  { id: 'COMPLETED', label: 'Completed' },
  { id: 'FAILED', label: 'Failed' },
];

const statusTone = (status: ImportStatus) => {
  if (status === 'FAILED') return 'danger';
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANDIDATES_READY' || status === 'PARTIAL') return 'warn';
  return 'info';
};

export default function ImportsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return imports.filter((row) => {
      if (status === 'PROCESSING' && !['QUEUED', 'ANALYZING', 'PARSING', 'CHUNKING', 'MERGING', 'SCORING'].includes(row.status)) return false;
      if (status !== 'ALL' && status !== 'PROCESSING' && row.status !== status) return false;
      if (!needle) return true;
      return (
        row.filename.toLowerCase().includes(needle) ||
        row.userName.toLowerCase().includes(needle) ||
        row.collectionTitle.toLowerCase().includes(needle)
      );
    });
  }, [search, status]);

  const columns: Array<Column<ImportRow>> = [
    {
      key: 'file',
      header: 'File',
      sortValue: (row) => row.filename,
      render: (row) => (
        <div>
          <span className="u-name mono">{row.filename}</span>
          <span className="u-mail">
            {row.type} · {timeAgo(row.createdAt)}
          </span>
        </div>
      ),
    },
    {
      key: 'user',
      header: 'Uploaded by',
      sortValue: (row) => row.userName,
      render: (row) => (
        <div className="row" style={{ gap: 6 }}>
          <Avatar name={row.userName} size="sm" />
          <div className="table-user-copy">
            <span className="u-name">{row.userName}</span>
            <span className="u-mail">{row.collectionTitle}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (row) => row.status,
      render: (row) => <Badge tone={statusTone(row.status)} dot>{row.status.replace('_', ' ')}</Badge>,
    },
    {
      key: 'progress',
      header: 'Stage',
      width: '170px',
      sortValue: (row) => row.progress,
      render: (row) => (
        <div>
          <Progress
            value={row.progress}
            tone={row.status === 'FAILED' ? 'danger' : row.status === 'COMPLETED' ? 'success' : 'rose'}
          />
          <span className="cell-sub">{row.stage}</span>
        </div>
      ),
    },
    {
      key: 'messages',
      header: 'Messages',
      align: 'right',
      sortValue: (row) => row.messages,
      render: (row) => <span className="num">{fmtNumber(row.messages)}</span>,
    },
    {
      key: 'candidates',
      header: 'Candidates',
      align: 'right',
      sortValue: (row) => row.candidates,
      render: (row) => (
        <span className="num">
          {row.candidates}
          {row.kept > 0 ? <span className="cell-sub">{row.kept} kept</span> : null}
        </span>
      ),
    },
    {
      key: 'duration',
      header: 'Duration',
      align: 'right',
      sortValue: (row) => row.duration,
      render: (row) => <span className="num muted">{row.duration > 0 ? `${row.duration}s` : '—'}</span>,
    },
  ];

  const processing = imports.filter((row) => ['QUEUED', 'ANALYZING', 'PARSING', 'CHUNKING', 'MERGING', 'SCORING'].includes(row.status)).length;
  const failed = imports.filter((row) => row.status === 'FAILED').length;
  const ready = imports.filter((row) => row.status === 'CANDIDATES_READY').length;

  return (
    <>
      <PageHeader
        kicker="Operations"
        title="Imports"
        sub="WhatsApp TXT and ZIP imports moving through the parser, chunker, and Gemini scoring pipeline."
        actions={
          <>
            <button type="button" className="btn btn-outline">
              <Icon name="refresh" size={15} /> Recover jobs
            </button>
            <button type="button" className="btn btn-primary">
              <Icon name="imports" size={15} /> Upload for user
            </button>
          </>
        }
      />

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat reveal">
          <div className="stat-top"><span className="stat-label">Processing</span><span className="stat-icon is-info"><Icon name="refresh" size={17} /></span></div>
          <div className="stat-value">{processing}</div>
          <div className="stat-meta">Queued, parsing, or scoring</div>
        </div>
        <div className="card stat reveal reveal-1">
          <div className="stat-top"><span className="stat-label">Awaiting review</span><span className="stat-icon"><Icon name="eye" size={17} /></span></div>
          <div className="stat-value">{ready}</div>
          <div className="stat-meta">Candidates ready to keep</div>
        </div>
        <div className="card stat reveal reveal-2">
          <div className="stat-top"><span className="stat-label">Failed</span><span className="stat-icon is-violet"><Icon name="alert" size={17} /></span></div>
          <div className="stat-value">{failed}</div>
          <div className="stat-meta">Needs retry or uploader fix</div>
        </div>
        <div className="card stat reveal reveal-3">
          <div className="stat-top"><span className="stat-label">Success rate</span><span className="stat-icon is-success"><Icon name="check" size={17} /></span></div>
          <div className="stat-value">96.4%</div>
          <div className="stat-meta">Last 30 days</div>
        </div>
      </div>

      <div className="toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Search file, uploader, collection…" />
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
        rowKey={(row) => row.id}
        pageSize={8}
        initialSortKey="file"
        onRowClick={(row) => router.push(`/imports/${row.id}`)}
        emptyTitle="No imports match those filters"
        emptyBody="Try a different status or clear the search."
      />

      <div className="callout callout-warn" style={{ marginTop: 18 }}>
        <Icon name="alert" size={16} />
        <div>
          The worker queue is in memory. On API restart, boot recovery re-claims <span className="mono">QUEUED</span>{' '}
          jobs once. A job that fails three times is marked failed and is not retried automatically.
        </div>
      </div>
    </>
  );
}
