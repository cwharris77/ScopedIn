'use client';

import { useShow } from '@refinedev/core';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

type AdminUser = { id: string; email: string | null };

function UserEditForm({ user }: { user: AdminUser }) {
  return (
    <div className="space-y-5 rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Email
        </p>
        <p className="mt-1 text-sm text-[--color-text]">{user.email ?? '—'}</p>
      </div>

      <div className="flex gap-3 pt-2">
        <Link
          href={`/admin/users/${user.id}`}
          className="rounded-lg border border-[--color-border] px-4 py-2 text-sm font-medium text-[--color-text] hover:bg-[--color-background]">
          Back
        </Link>
      </div>
    </div>
  );
}

export default function UserEditPage() {
  const { query } = useShow<AdminUser>({ resource: 'admin_users' });
  const user = query.data?.data;

  return (
    <div className="max-w-lg space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={user ? `/admin/users/${user.id}` : '/admin/users'}
          className="flex items-center gap-1.5 text-sm text-[--color-text-muted] hover:text-[--color-text]">
          <ArrowLeft className="size-4" />
          Back
        </Link>
      </div>

      <h1 className="text-2xl font-bold text-[--color-text]">Edit User</h1>

      {query.isLoading && (
        <div className="h-40 animate-pulse rounded-xl bg-[--color-background-secondary]" />
      )}

      {user && <UserEditForm key={user.id} user={user} />}
    </div>
  );
}
