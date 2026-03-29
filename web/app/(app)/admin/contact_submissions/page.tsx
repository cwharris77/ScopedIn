'use client';

import { useList } from '@refinedev/core';
import { useState } from 'react';

type ContactSubmission = {
  id: string;
  created_at: string;
  kind: 'support' | 'feedback';
  email: string | null;
  body: string;
  user_id: string | null;
};

export default function ContactSubmissionsPage() {
  const [kindFilter, setKindFilter] = useState('');
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const PAGE_SIZE = 25;

  const { query, result } = useList<ContactSubmission>({
    resource: 'contact_submissions',
    pagination: { currentPage: page, pageSize: PAGE_SIZE },
    sorters: [{ field: 'created_at', order: 'desc' }],
    filters: [
      ...(kindFilter ? [{ field: 'kind', operator: 'eq' as const, value: kindFilter }] : []),
    ],
  });

  const isLoading = query.isLoading;
  const submissions = result.data ?? [];
  const total = result.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[--color-text]">Contact Submissions</h1>
          <p className="mt-0.5 text-sm text-[--color-text-muted]">{total} total</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select
          value={kindFilter}
          onChange={(e) => {
            setKindFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-2 text-sm text-[--color-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary]">
          <option value="">All types</option>
          <option value="support">Support</option>
          <option value="feedback">Feedback</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[--color-border]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[--color-border] bg-[--color-background-secondary]">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Type
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Email
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Message
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Submitted
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-[--color-border]">
                  {Array.from({ length: 4 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-[--color-border]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading &&
              submissions.map((s) => (
                <>
                  <tr
                    key={s.id}
                    onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                    className="cursor-pointer border-b border-[--color-border] transition-colors hover:bg-[--color-background-secondary]">
                    <td className="px-4 py-3">
                      <span
                        className={[
                          'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                          s.kind === 'support'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-[--color-primary]/20 text-[--color-primary]',
                        ].join(' ')}>
                        {s.kind}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[--color-text]">{s.email ?? '—'}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-[--color-text-muted]">
                      {s.body}
                    </td>
                    <td className="px-4 py-3 text-[--color-text-muted]">
                      {new Date(s.created_at).toLocaleDateString()}{' '}
                      <span className="text-xs">
                        {new Date(s.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>
                  </tr>
                  {expanded === s.id && (
                    <tr key={`${s.id}-expanded`} className="border-b border-[--color-border]">
                      <td
                        colSpan={4}
                        className="bg-[--color-background-secondary] px-4 py-4 text-sm text-[--color-text]">
                        <p className="whitespace-pre-wrap">{s.body}</p>
                        {s.user_id && (
                          <p className="mt-2 text-xs text-[--color-text-muted]">
                            User ID: {s.user_id}
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            {!isLoading && submissions.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-sm text-[--color-text-muted]">
                  No submissions yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[--color-text-muted]">
          <span>
            Page {page} of {totalPages} ({total} submissions)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
