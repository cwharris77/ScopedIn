'use client';

import { useQuery } from '@tanstack/react-query';

type AdminMetrics = {
  userCount: number;
  taskCount: number;
  completedTaskCount: number;
  newUsers7d: number;
  newUsers30d: number;
  tierFree: number;
  tierPro: number;
  completedTasks7d: number;
  completedTasks30d: number;
  activeUsers7d: number;
  activeUsers30d: number;
  avgAccuracy: number | null;
  projectCount: number;
  tagCount: number;
};

async function fetchAdminMetrics(): Promise<AdminMetrics> {
  const res = await fetch('/api/admin/stats', { credentials: 'include' });
  if (!res.ok) {
    throw new Error(res.status === 403 ? 'Forbidden' : 'Failed to load metrics');
  }
  return res.json();
}

function MetricCard({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string | number;
  subtext?: string;
}) {
  return (
    <article
      className="rounded-xl border border-border bg-background-secondary p-6"
      aria-label={`${label}: ${value}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-text">{value}</p>
      {subtext != null && <p className="mt-0.5 text-xs text-text-muted">{subtext}</p>}
    </article>
  );
}

function MetricCardSkeleton() {
  return (
    <div
      className="rounded-xl border border-border bg-background-secondary p-6"
      role="status"
      aria-label="Loading metric">
      <div className="h-3 w-24 animate-pulse rounded bg-border" />
      <div className="mt-3 h-8 w-16 animate-pulse rounded bg-border" />
    </div>
  );
}

export function AdminDashboard() {
  const {
    data: metrics,
    error,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: fetchAdminMetrics,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  if (isError && error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger/10 p-6" role="alert">
        <h2 className="text-lg font-semibold text-danger">Unable to load metrics</h2>
        <p className="mt-1 text-sm text-danger/90">
          {error instanceof Error ? error.message : 'An error occurred'}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 rounded-lg bg-danger/20 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/30">
          Retry
        </button>
      </div>
    );
  }

  if (isPending || !metrics) {
    return (
      <div className="space-y-8">
        <h1 className="text-2xl font-bold text-text">Dashboard</h1>
        <section aria-label="Overview metrics">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
            Overview
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <MetricCardSkeleton key={i} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  const m = metrics;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-text">Dashboard</h1>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="self-start rounded-lg border border-border bg-background-secondary px-4 py-2 text-sm font-medium text-text hover:bg-background-tertiary disabled:opacity-50">
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <section aria-label="Overview metrics">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Overview
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard label="Users" value={m.userCount} />
          <MetricCard label="Tasks" value={m.taskCount} />
          <MetricCard label="Completed" value={m.completedTaskCount} />
        </div>
      </section>

      <section aria-label="Growth metrics">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Growth
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard label="New users (7d)" value={m.newUsers7d} />
          <MetricCard label="New users (30d)" value={m.newUsers30d} />
          <MetricCard label="Free tier" value={m.tierFree} />
          <MetricCard label="Pro tier" value={m.tierPro} />
        </div>
      </section>

      <section aria-label="Activity metrics">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Activity
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <MetricCard label="Tasks completed (7d)" value={m.completedTasks7d} />
          <MetricCard label="Tasks completed (30d)" value={m.completedTasks30d} />
        </div>
      </section>

      <section aria-label="Engagement metrics">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Engagement
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <MetricCard
            label="Active users (7d)"
            value={m.activeUsers7d}
            subtext="Users who completed ≥1 task"
          />
          <MetricCard
            label="Active users (30d)"
            value={m.activeUsers30d}
            subtext="Users who completed ≥1 task"
          />
        </div>
      </section>

      <section aria-label="Estimation accuracy">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Estimation accuracy
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <MetricCard
            label="Avg accuracy"
            value={m.avgAccuracy != null ? `${m.avgAccuracy}%` : '—'}
            subtext="From daily logs (completed tasks with estimates)"
          />
        </div>
      </section>

      <section aria-label="Feature adoption">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-text-muted">
          Adoption
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <MetricCard label="Projects" value={m.projectCount} />
          <MetricCard label="Tags" value={m.tagCount} />
        </div>
      </section>

      <p className="text-sm text-text-muted">
        Web vs mobile traffic: use PostHog to segment by platform (app vs web).
      </p>
    </div>
  );
}
