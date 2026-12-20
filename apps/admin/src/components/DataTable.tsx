'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './ui/Icon';
import { EmptyState } from './ui';

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right';
  width?: string;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  selectable = false,
  pageSize = 8,
  initialSortKey,
  initialSortDir = 'desc',
  emptyTitle = 'Nothing to show',
  emptyBody,
  selectionActions,
}: {
  columns: Array<Column<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  pageSize?: number;
  initialSortKey?: string;
  initialSortDir?: 'asc' | 'desc';
  emptyTitle?: string;
  emptyBody?: string;
  selectionActions?: (selected: T[]) => ReactNode;
}) {
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState<string | undefined>(initialSortKey);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((entry) => entry.key === sortKey);
    if (!column?.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const left = column.sortValue!(a);
      const right = column.sortValue!(b);
      if (left === right) return 0;
      const result = left > right ? 1 : -1;
      return sortDir === 'asc' ? result : -result;
    });
  }, [rows, sortKey, sortDir, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * pageSize;
  const visible = sorted.slice(start, start + pageSize);
  const allOnPageSelected = visible.length > 0 && visible.every((row) => selected.has(rowKey(row)));

  const toggleSort = (column: Column<T>) => {
    if (!column.sortValue) return;
    if (sortKey === column.key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(column.key);
      setSortDir('desc');
    }
    setPage(0);
  };

  const toggleRow = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (allOnPageSelected) {
        visible.forEach((row) => next.delete(rowKey(row)));
      } else {
        visible.forEach((row) => next.add(rowKey(row)));
      }
      return next;
    });
  };

  if (sorted.length === 0) {
    return (
      <div className="card table-card">
        <EmptyState title={emptyTitle} body={emptyBody} />
      </div>
    );
  }

  const selectedRows = sorted.filter((row) => selected.has(rowKey(row)));

  return (
    <div className="card table-card">
      {selectable && selectedRows.length > 0 ? (
        <div className="bulkbar">
          <span>{selectedRows.length} selected</span>
          <span className="spacer" />
          {selectionActions ? selectionActions(selectedRows) : null}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      ) : null}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {selectable ? (
                <th style={{ width: 42 }}>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={allOnPageSelected}
                    onChange={togglePage}
                    aria-label="Select all rows on this page"
                  />
                </th>
              ) : null}
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={column.align === 'right' ? 'is-numeric' : undefined}
                  style={column.width ? { width: column.width } : undefined}
                >
                  {column.sortValue ? (
                    <button
                      type="button"
                      className={`th-sort${sortKey === column.key ? ' is-active' : ''}`}
                      onClick={() => toggleSort(column)}
                    >
                      {column.header}
                      <Icon name="sort" size={11} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
              {onRowClick ? <th style={{ width: 46 }} aria-label="Open" /> : null}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const id = rowKey(row);
              return (
                <tr
                  key={id}
                  className={`${onRowClick ? 'is-clickable' : ''}${selected.has(id) ? ' is-selected' : ''}`}
                  onClick={() => onRowClick?.(row)}
                >
                  {selectable ? (
                    <td onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="checkbox"
                        checked={selected.has(id)}
                        onChange={() => toggleRow(id)}
                        aria-label={`Select row ${id}`}
                      />
                    </td>
                  ) : null}
                  {columns.map((column) => (
                    <td key={column.key} className={column.align === 'right' ? 'is-numeric' : undefined}>
                      {column.render(row)}
                    </td>
                  ))}
                  {onRowClick ? (
                    <td>
                      <div className="row-actions">
                        <span className="icon-btn" aria-hidden="true">
                          <Icon name="chevronRight" size={15} />
                        </span>
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="table-foot">
        <span>
          Showing <strong>{start + 1}</strong>–<strong>{Math.min(start + pageSize, sorted.length)}</strong> of{' '}
          <strong>{sorted.length}</strong>
        </span>
        <div className="pager">
          <button
            type="button"
            className="pager-btn"
            onClick={() => setPage(Math.max(0, currentPage - 1))}
            disabled={currentPage === 0}
            aria-label="Previous page"
          >
            <Icon name="chevronLeft" size={14} />
          </button>
          {Array.from({ length: pageCount }, (_, index) => index)
            .filter((index) => index === 0 || index === pageCount - 1 || Math.abs(index - currentPage) <= 1)
            .map((index, position, list) => (
              <span key={index} style={{ display: 'contents' }}>
                {position > 0 && list[position - 1] !== index - 1 ? (
                  <span className="pager-btn" aria-hidden="true">
                    …
                  </span>
                ) : null}
                <button
                  type="button"
                  className={`pager-btn${index === currentPage ? ' is-active' : ''}`}
                  onClick={() => setPage(index)}
                >
                  {index + 1}
                </button>
              </span>
            ))}
          <button
            type="button"
            className="pager-btn"
            onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
            disabled={currentPage === pageCount - 1}
            aria-label="Next page"
          >
            <Icon name="chevronRight" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
