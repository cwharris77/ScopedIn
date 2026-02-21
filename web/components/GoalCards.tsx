'use client';

import { useGoals, type UserGoal } from '@shared/hooks/useGoals';
import { Target, Trophy } from 'lucide-react';

function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') {
    return `${goal.target_value}% accuracy`;
  }
  if (goal.type === 'cadence') {
    return `${goal.target_value} tasks/week`;
  }
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}

export function GoalCards() {
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal } = useGoals();

  if (loading) {
    return (
      <div className="rounded-xl bg-background-secondary p-4 min-h-0">
        <div className="flex items-center gap-2">
          <Target size={20} className="text-primary animate-pulse" />
          <p className="text-text-secondary text-sm">Loading goals...</p>
        </div>
      </div>
    );
  }

  if (goals.length === 0) {
    return (
      <div className="rounded-xl bg-background-secondary p-4 min-h-0">
        <div className="mb-1.5 flex items-center gap-2">
          <Target size={18} className="text-primary" />
          <h2 className="text-lg font-semibold text-white">Goals</h2>
        </div>
        <p className="text-md text-text-muted">
          Add goals in Settings. E.g. &quot;85% accuracy&quot; or &quot;5 tasks/week&quot;.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-background-secondary p-4 min-h-0 overflow-y-auto max-h-48">
      <div className="mb-2 flex items-center gap-2">
        <Target size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-white">Goals</h2>
      </div>

      <div className="space-y-2">
        {goals.map((goal) => {
          const latest = getLatestCheckpoint(goal.id);
          const streak = getStreakForGoal(goal.id);
          const met = latest?.achieved ?? false;

          return (
            <div
              key={goal.id}
              className="flex items-center justify-between rounded-lg bg-background p-4 border border-border">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    met ? 'bg-success/20 text-success' : 'bg-warning/20 text-warning'
                  }`}>
                  {met ? <Trophy size={20} /> : <Target size={20} />}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{formatGoalLabel(goal)}</p>
                  <p className="text-sm text-text-muted">
                    {latest
                      ? `Last week: ${latest.actual_value ?? '-'}${goal.type === 'accuracy' ? '%' : ''} — ${
                          met ? 'Met' : 'Missed'
                        }`
                      : 'No data yet'}
                    {streak > 0 && ` • ${streak} week streak`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => deactivateGoal(goal.id)}
                className="shrink-0 text-xs text-text-muted hover:text-danger transition"
                aria-label="Remove goal">
                Remove
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
