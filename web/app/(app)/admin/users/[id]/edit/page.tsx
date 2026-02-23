'use client';

import { useShow, useUpdate } from '@refinedev/core';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

type AdminUser = { id: string; email: string | null; tier: string };

function UserEditForm({ user }: { user: AdminUser }) {
  const { mutate: update, mutation } = useUpdate();
  const saving = mutation.isPending;
  const router = useRouter();
  const [tier, setTier] = useState(user.tier ?? 'free');

  function handleSave() {
    update(
      { resource: 'user_profiles', id: user.id, values: { tier } },
      { onSuccess: () => router.push(`/admin/users/${user.id}`) }
    );
  }

  return (
    <div className="space-y-5 rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Email
        </p>
        <p className="mt-1 text-sm text-[--color-text]">{user.email ?? '—'}</p>
      </div>

      <div>
        <label
          htmlFor="tier-select"
          className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Tier
        </label>
        <select
          id="tier-select"
          value={tier}
          onChange={(e) => setTier(e.target.value)}
          className="mt-1.5 block w-full rounded-lg border border-[--color-border] bg-[--color-background] px-3 py-2 text-sm text-[--color-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary]">
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </select>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || tier === (user.tier ?? 'free')}
          className="rounded-lg bg-[--color-primary] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
        <Link
          href={`/admin/users/${user.id}`}
          className="rounded-lg border border-[--color-border] px-4 py-2 text-sm font-medium text-[--color-text] hover:bg-[--color-background]">
          Cancel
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
