'use client';

import { useAiInsights } from '@/hooks/useAiInsights';
import { AI_INSIGHTS_TASK_MIN, TASK_STATUS } from '@shared/constants';
import { useTasks } from '@shared/hooks/useTasks';
import { Sparkles } from 'lucide-react';
import { AiInsightsCard } from './AiInsightsCard';

export function AiInsights() {
  const { tasks, loading: tasksLoading } = useTasks();
  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const tasksNeeded = Math.max(0, AI_INSIGHTS_TASK_MIN - completedTasks.length);

  const { analysis, loading, isError, regenLoading, regen, refetch } = useAiInsights({
    enabled: !tasksLoading && completedTasks.length >= AI_INSIGHTS_TASK_MIN,
  });

  const hasPatterns = analysis?.has_patterns !== false;

  if (tasksNeeded > 0 || (analysis && !hasPatterns)) {
    const message =
      tasksNeeded > 0
        ? `Complete ${tasksNeeded} more task${tasksNeeded > 1 ? 's' : ''} to unlock AI insights.`
        : 'Complete more tasks with time estimates to unlock pattern detection.';
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={20} className="text-primary" />
            <h2 className="text-lg font-semibold text-white">AI Insights</h2>
          </div>
          <p className="text-text-secondary text-sm">{message}</p>
        </div>
      </div>
    );
  }

  if (loading && !analysis) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-primary animate-pulse" />
          <p className="text-text-secondary">Loading insights…</p>
        </div>
      </div>
    );
  }

  if (isError && !analysis) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <Sparkles size={20} className="text-text-muted" />
          <button
            type="button"
            onClick={() => refetch()}
            className="text-primary text-sm font-semibold hover:underline">
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!analysis) return null;

  return <AiInsightsCard analysis={analysis} regenLoading={regenLoading} onRegen={regen} />;
}
