'use client';

import { useShow, useNavigation } from '@refinedev/core';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

type AdminUser = {
  id: string;
  email: string | null;
  tier: string;
  created_at: string;
  task_count: number;
  project_count: number;
};

export default function UserShowPage() {
  const { query } = useShow<AdminUser>({ resource: 'admin_users' });
  const { edit } = useNavigation();
  const user = query.data?.data;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/users"
          className="flex items-center gap-1.5 text-sm text-[--color-text-muted] hover:text-[--color-text]">
          <ArrowLeft className="size-4" />
          Users
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[--color-text]">User Detail</h1>
        {user && (
          <button
            type="button"
            onClick={() => edit('admin_users', user.id)}
            className="rounded-lg bg-[--color-primary] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            Edit Tier
          </button>
        )}
      </div>

      {query.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl bg-[--color-background-secondary]"
            />
          ))}
        </div>
      )}

      {user && (
        <div className="divide-y divide-[--color-border] rounded-xl border border-[--color-border] bg-[--color-background-secondary]">
          {[
            { label: 'Email', value: user.email ?? '—' },
            {
              label: 'Tier',
              value: (
                <span
                  className={[
                    'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                    user.tier === 'pro'
                      ? 'bg-[--color-primary]/20 text-[--color-primary]'
                      : 'bg-[--color-border] text-[--color-text-muted]',
                  ].join(' ')}>
                  {user.tier ?? 'free'}
                </span>
              ),
            },
            {
              label: 'Joined',
              value: new Date(user.created_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              }),
            },
            { label: 'Tasks', value: String(user.task_count) },
            { label: 'Projects', value: String(user.project_count) },
            {
              label: 'User ID',
              value: <code className="text-xs text-[--color-text-muted]">{user.id}</code>,
            },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between px-5 py-3.5">
              <span className="text-sm font-medium text-[--color-text-muted]">{label}</span>
              <span className="text-sm text-[--color-text]">{value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
