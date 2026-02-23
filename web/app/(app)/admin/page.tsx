'use client';

import { useQuery } from '@tanstack/react-query';
import { StatCard, StatCardSkeleton } from '@/components/admin/StatCard';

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

async function fetchMetrics(): Promise<AdminMetrics> {
  const res = await fetch('/api/admin/stats', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load metrics');
  return res.json();
}

export default function AdminDashboardPage() {
  const {
    data: m,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: fetchMetrics,
    staleTime: 60_000,
  });

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[--color-text]">Dashboard</h1>
          <p className="mt-0.5 text-sm text-[--color-text-muted]">ScopedIn platform overview</p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-1.5 text-sm text-[--color-text] hover:bg-[--color-background] disabled:opacity-50">
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          Failed to load metrics.{' '}
          <button onClick={() => refetch()} className="underline">
            Retry
          </button>
        </div>
      )}

      {/* App Health */}
      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          App Health
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isPending ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard
                label="Total Users"
                value={m!.userCount}
                subtext={`+${m!.newUsers7d} this week`}
              />
              <StatCard label="Total Tasks" value={m!.taskCount} />
              <StatCard
                label="Active Users (7d)"
                value={m!.activeUsers7d}
                subtext="Completed ≥1 task"
              />
              <StatCard
                label="Completion Rate"
                value={
                  m!.taskCount > 0
                    ? `${Math.round((m!.completedTaskCount / m!.taskCount) * 100)}%`
                    : '—'
                }
                subtext={`${m!.completedTaskCount} completed`}
              />
            </>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Growth
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isPending ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard label="New Users (7d)" value={m!.newUsers7d} />
              <StatCard label="New Users (30d)" value={m!.newUsers30d} />
              <StatCard label="Free Tier" value={m!.tierFree} />
              <StatCard label="Pro Tier" value={m!.tierPro} />
            </>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Feature Adoption
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {isPending ? (
            Array.from({ length: 3 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard label="Projects" value={m!.projectCount} />
              <StatCard label="Tags" value={m!.tagCount} />
              <StatCard
                label="Avg Accuracy"
                value={m!.avgAccuracy != null ? `${m!.avgAccuracy}%` : '—'}
                subtext="From daily logs"
              />
            </>
          )}
        </div>
      </section>

      {/* Charts and traffic will be added in Tasks 8 and 10 */}
    </div>
  );
}
