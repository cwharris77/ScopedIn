'use client';

import { TASK_STATUS } from '@shared/constants';
import { useTasks } from '@shared/hooks/useTasks';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import { AiInsights } from './AiInsights';
import { CollapsibleAllTimeStats } from './CollapsibleAllTimeStats';
import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';
import { GoalCards } from './GoalCards';
import { MilestoneCallouts } from './MilestoneCallouts';
import { WeeklyDigestCard } from './WeeklyDigestCard';

const AdvancedAnalyticsDashboard = dynamic(
  () =>
    import('@/app/(app)/analytics/components/AdvancedAnalyticsDashboard').then((m) => ({
      default: m.AdvancedAnalyticsDashboard,
    })),
  {
    ssr: false,
    loading: () => <div className="h-48 animate-pulse rounded-xl bg-background-secondary" />,
  }
);

const AccuracyTrend = dynamic(
  () => import('./AccuracyTrend').then((m) => ({ default: m.AccuracyTrend })),
  {
    ssr: false,
    loading: () => (
      <div className="analytics-chart-item h-64 animate-pulse rounded-xl bg-background-secondary" />
    ),
  }
);

const PerformanceChart = dynamic(
  () => import('./PerformanceChart').then((m) => ({ default: m.PerformanceChart })),
  {
    ssr: false,
    loading: () => (
      <div className="analytics-chart-item h-64 animate-pulse rounded-xl bg-background-secondary" />
    ),
  }
);

export default function AnalyticsContent() {
  const { tasks, loading, refetch } = useTasks();

  // Always fetch fresh data when the analytics page is visited — staleTime would otherwise
  // serve the cached snapshot from the last mutation optimistic update without hitting the server.
  useMountEffect(() => {
    void refetch();
  });

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === TASK_STATUS.COMPLETED),
    [tasks]
  );
  const recentCompletedTasks = useMemo(() => completedTasks.slice(0, 5), [completedTasks]);

  if (loading && tasks.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-text-muted">Loading…</p>
      </div>
    );
  }

  if (completedTasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3 text-center px-6">
        <p className="text-lg font-semibold text-text">Your insights are waiting</p>
        <p className="text-sm text-text-muted max-w-sm">
          Complete your first task to start tracking accuracy. You&apos;ll see your estimation
          trend, time by project, accuracy by tag, and AI-generated insights.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="pageheader">Analytics</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <WeeklyDigestCard />
        <GoalCards />
      </div>
      <AiInsights />
      <MilestoneCallouts />
      <AccuracyTrend tasks={completedTasks} />
      <PerformanceChart tasks={recentCompletedTasks} />
      <AdvancedAnalyticsDashboard tasks={completedTasks} />
      <CollapsibleAllTimeStats />
      <CollapsibleExportPanel />
    </div>
  );
}
