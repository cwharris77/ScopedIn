'use client';

import { Target, Trophy } from 'lucide-react';
import { useGoals, type UserGoal } from '@shared/hooks/useGoals';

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
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="flex items-center gap-2">
          <Target size={20} className="text-primary animate-pulse" />
          <p className="text-text-secondary">Loading goals...</p>
        </div>
      </div>
    );
  }

  if (goals.length === 0) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <div className="flex items-center gap-2 mb-2">
          <Target size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-white">Goals</h2>
        </div>
        <p className="text-sm text-text-muted">
          Add goals in Settings to track your progress. For example: &quot;85% scoping
          accuracy&quot; or &quot;5 tasks per week&quot;.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-background-secondary p-6 space-y-4">
      <div className="flex items-center gap-2">
        <Target size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-white">Goals</h2>
      </div>

      <div className="space-y-3">
        {goals.map((goal) => {
          const latest = getLatestCheckpoint(goal.id);
          const streak = getStreakForGoal(goal.id);
          const met = latest?.achieved ?? false;

          return (
            <div
              key={goal.id}
              className="flex items-center justify-between rounded-lg bg-background p-4 border border-border">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${
                    met ? 'bg-success/20 text-success' : 'bg-warning/20 text-warning'
                  }`}>
                  {met ? <Trophy size={20} /> : <Target size={20} />}
                </div>
                <div>
                  <p className="font-medium text-white">{formatGoalLabel(goal)}</p>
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
                className="text-xs text-text-muted hover:text-danger transition"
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
