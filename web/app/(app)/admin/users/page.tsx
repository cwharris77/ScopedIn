'use client';

import { useList, useNavigation } from '@refinedev/core';
import { useState } from 'react';

type AdminUser = {
  id: string;
  email: string | null;
  tier: string;
  created_at: string;
  task_count: number;
  project_count: number;
};

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const { query, result } = useList<AdminUser>({
    resource: 'admin_users',
    pagination: { currentPage: page, pageSize: PAGE_SIZE },
    sorters: [{ field: 'created_at', order: 'desc' }],
    filters: [
      ...(tierFilter ? [{ field: 'tier', operator: 'eq' as const, value: tierFilter }] : []),
    ],
  });

  const { show, edit } = useNavigation();
  const isLoading = query.isLoading;
  const users = result.data ?? [];
  const total = result.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Client-side email search (PostgREST ilike on auth.users via view may not work)
  const filtered = search
    ? users.filter((u: AdminUser) => u.email?.toLowerCase().includes(search.toLowerCase()))
    : users;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[--color-text]">Users</h1>
          <p className="mt-0.5 text-sm text-[--color-text-muted]">{total} total</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <input
          type="search"
          placeholder="Search email…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-2 text-sm text-[--color-text] placeholder:text-[--color-text-muted] focus:outline-none focus:ring-2 focus:ring-[--color-primary]"
        />
        <select
          value={tierFilter}
          onChange={(e) => {
            setTierFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-2 text-sm text-[--color-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary]">
          <option value="">All tiers</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[--color-border]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[--color-border] bg-[--color-background-secondary]">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Email
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Tier
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Tasks
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Projects
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                Joined
              </th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-[--color-border]">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-[--color-border]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading &&
              filtered.map((user: AdminUser) => (
                <tr
                  key={user.id}
                  className="border-b border-[--color-border] transition-colors hover:bg-[--color-background-secondary]">
                  <td className="px-4 py-3 text-[--color-text]">{user.email ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span
                      className={[
                        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                        user.tier === 'pro'
                          ? 'bg-[--color-primary]/20 text-[--color-primary]'
                          : 'bg-[--color-border] text-[--color-text-muted]',
                      ].join(' ')}>
                      {user.tier ?? 'free'}
                    </span>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[--color-text-muted]">
                    {user.task_count}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[--color-text-muted]">
                    {user.project_count}
                  </td>
                  <td className="px-4 py-3 text-[--color-text-muted]">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => show('admin_users', user.id)}
                        className="text-xs text-[--color-primary] hover:underline">
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => edit('admin_users', user.id)}
                        className="text-xs text-[--color-text-muted] hover:text-[--color-text]">
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[--color-text-muted]">
                  No users found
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
            Page {page} of {totalPages} ({total} users)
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
