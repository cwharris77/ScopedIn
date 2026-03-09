// shared/utils/goals.ts
import type { UserGoal } from '../hooks/useGoals';

export function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') return `${goal.target_value}% accuracy`;
  if (goal.type === 'cadence') return `${goal.target_value} tasks/week`;
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}
