'use client';

import { useEffect, useState } from 'react';

type Stats = {
  userCount: number;
  taskCount: number;
  webUserCount: number;
  mobileUserCount: number;
} | null;

export function AdminDashboard() {
  const [stats, setStats] = useState<Stats>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/stats', { credentials: 'include' })
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 403 ? 'Forbidden' : 'Failed to load');
        return r.json();
      })
      .then(setStats)
      .catch((e) => setError(e instanceof Error ? e.message : 'Error'));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6">
        <h2 className="text-lg font-semibold text-red-400">System</h2>
        <p className="text-sm text-red-300">{error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="rounded-xl border border-gray-700 bg-gray-800/50 p-6">
        <h2 className="text-lg font-semibold text-white">System</h2>
        <p className="text-sm text-gray-400">Loading…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Dashboard</h1>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-400">
          Overview
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-gray-700 bg-gray-800/50 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Users</p>
            <p className="mt-1 text-2xl font-bold text-white">{stats.userCount}</p>
          </div>
          <div className="rounded-xl border border-gray-700 bg-gray-800/50 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Tasks</p>
            <p className="mt-1 text-2xl font-bold text-white">{stats.taskCount}</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-400">
          By platform
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-700 bg-gray-800/50 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Web</p>
            <p className="mt-1 text-2xl font-bold text-white">{stats.webUserCount}</p>
          </div>
          <div className="rounded-xl border border-gray-700 bg-gray-800/50 p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Mobile</p>
            <p className="mt-1 text-2xl font-bold text-white">{stats.mobileUserCount}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
