'use client';

import { useEffect, useState } from 'react';

type Stats = { userCount: number; taskCount: number } | null;

export function SystemSection() {
  const [stats, setStats] = useState<Stats>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 403 ? 'Forbidden' : 'Failed to load');
        return r.json();
      })
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : 'Error'));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-4">System</h2>
        <p className="text-sm text-danger">{error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-4">System</h2>
        <p className="text-sm text-text-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">System</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Users</p>
          <p className="mt-1 text-2xl font-bold text-white">{stats.userCount}</p>
        </div>
        <div className="rounded-lg border border-border bg-background p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Tasks</p>
          <p className="mt-1 text-2xl font-bold text-white">{stats.taskCount}</p>
        </div>
      </div>
    </div>
  );
}
