'use client';

import { useList } from '@refinedev/core';
import { useState } from 'react';

type Column = {
  key: string;
  label: string;
  render?: (val: unknown, row: Record<string, unknown>) => React.ReactNode;
};

export function ResourceTable({
  resource,
  columns,
  title,
  defaultSort = 'created_at',
}: {
  resource: string;
  columns: Column[];
  title: string;
  defaultSort?: string;
}) {
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const { query, result } = useList({
    resource,
    pagination: { currentPage: page, pageSize: PAGE_SIZE },
    sorters: [{ field: defaultSort, order: 'desc' }],
  });

  const rows = (result.data ?? []) as Record<string, unknown>[];
  const total = result.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const isLoading = query.isLoading;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[--color-text]">{title}</h1>
        <p className="mt-0.5 text-sm text-[--color-text-muted]">{total} total</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[--color-border]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[--color-border] bg-[--color-background-secondary]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-[--color-border]">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-[--color-border]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading &&
              rows.map((row, i) => (
                <tr
                  key={String(row.id ?? i)}
                  className="border-b border-[--color-border] last:border-0 transition-colors hover:bg-[--color-background-secondary]/50">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-[--color-text]">
                      {col.render ? col.render(row[col.key], row) : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-sm text-[--color-text-muted]">
                  No records
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[--color-text-muted]">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 transition-colors hover:bg-[--color-background-secondary]">
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 transition-colors hover:bg-[--color-background-secondary]">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
