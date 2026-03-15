// shared/utils/goals.ts
import type { UserGoal, GoalCheckpoint } from '../hooks/useGoals';

export function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') return `${goal.target_value}% accuracy`;
  if (goal.type === 'cadence') return `${goal.target_value} tasks/week`;
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}

/**
 * Calculate the current streak of consecutive achieved checkpoints for a goal.
 *
 * A streak starts from the most recent achieved checkpoint (must be within 14 days)
 * and extends backwards through checkpoints that are 5-9 days apart (weekly windows).
 */
export function calculateGoalStreak(checkpoints: GoalCheckpoint[]): number {
  const cps = checkpoints
    .filter((c) => c.achieved)
    .sort((a, b) => b.window_end.localeCompare(a.window_end));

  if (cps.length === 0) return 0;

  let streak = 0;
  let prevEnd: Date | null = null;
  for (const cp of cps) {
    const cpEnd = new Date(cp.window_end);
    if (prevEnd === null) {
      const daysSince = (Date.now() - cpEnd.getTime()) / (24 * 60 * 60 * 1000);
      if (daysSince > 14) break;
      streak = 1;
      prevEnd = cpEnd;
    } else {
      const daysDiff = (prevEnd.getTime() - cpEnd.getTime()) / (24 * 60 * 60 * 1000);
      if (daysDiff >= 5 && daysDiff <= 9) {
        streak++;
        prevEnd = cpEnd;
      } else {
        break;
      }
    }
  }
  return streak;
}
