// shared/utils/goals.ts
import type { UserGoal, GoalCheckpoint } from '../hooks/useGoals';

export function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') return `${goal.target_value}% accuracy`;
  if (goal.type === 'cadence') return `${goal.target_value} tasks/week`;
  if (goal.type === 'hours') return `${goal.target_value}h tracked/wk`;
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}

/** Scope suffix when project or tag is set (callers pass resolved names). */
export function formatGoalScopeSuffix(
  goal: UserGoal,
  projectName?: string | null,
  tagName?: string | null
): string {
  if (goal.project_id && projectName) return ` · ${projectName}`;
  if (goal.tag_id && tagName) return ` · #${tagName}`;
  return '';
}

export function formatGoalHeading(
  goal: UserGoal,
  opts?: { projectName?: string | null; tagName?: string | null }
): string {
  return `${formatGoalLabel(goal)}${formatGoalScopeSuffix(goal, opts?.projectName, opts?.tagName)}`;
}

export function isDuplicateActiveGoal(
  goals: UserGoal[],
  type: UserGoal['type'],
  projectId: string | null,
  tagId: string | null
): boolean {
  return goals.some(
    (g) =>
      g.type === type &&
      (g.project_id ?? null) === (projectId ?? null) &&
      (g.tag_id ?? null) === (tagId ?? null)
  );
}

/** Display for "Last wk: …" lines in goal cards. */
export function formatCheckpointActualSuffix(
  goal: UserGoal,
  actualValue: number | null | undefined
): string {
  if (actualValue == null || Number.isNaN(Number(actualValue))) return '-';
  if (goal.type === 'accuracy') return `${Math.round(Number(actualValue))}%`;
  if (goal.type === 'hours') {
    const h = Math.round(Number(actualValue) * 10) / 10;
    return `${h}h`;
  }
  return String(Math.round(Number(actualValue)));
}

/** Parse and validate a raw goal target string for any goal type. Returns null if invalid. */
export function parseGoalTarget(type: UserGoal['type'], value: string): number | null {
  if (type === 'hours') {
    const v = parseFloat(value.replace(',', '.'));
    if (Number.isNaN(v) || v < 0.5 || v > 168) return null;
    return Math.round(v * 10) / 10;
  }
  const v = parseInt(value, 10);
  if (Number.isNaN(v) || v < 1) return null;
  if (type === 'accuracy' && v > 100) return null;
  if (type === 'cadence' && v > 50) return null;
  return v;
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
