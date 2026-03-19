/**
 * Goal checkpoint and milestone logic.
 * Computes whether active goals were met and records first-time achievements.
 */

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { calculatePerTaskAccuracy } from './accuracy.ts';
import type { TaskForAnalysis } from './data.ts';

export interface UserGoal {
  id: string;
  type: string;
  target_value: number | null;
  target_unit: string | null;
  window_days: number;
  project_id: string | null;
  tag_id: string | null;
}

/** Fetch all completed tasks in a date range for checkpoint computation. */
async function fetchTasksInWindow(
  supabase: SupabaseClient,
  userId: string,
  windowStart: Date,
  windowEnd: Date
): Promise<TaskForAnalysis[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(
      `
      id,
      name,
      estimated_minutes,
      actual_seconds,
      completed_at,
      started_at,
      priority,
      project_id,
      projects(name, color),
      task_tags(tag_id, tags(name))
    `
    )
    .eq('user_id', userId)
    .eq('status', 'completed')
    .gte('completed_at', windowStart.toISOString())
    .lte('completed_at', windowEnd.toISOString());

  if (error) return [];
  return (data ?? []) as TaskForAnalysis[];
}

function getWeekWindow(date: Date): { start: Date; end: Date } {
  const day = date.getDay();
  const monday = new Date(date);
  monday.setDate(date.getDate() - ((day + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

/** Get tasks that fall within a time window. */
function tasksInWindow(
  tasks: TaskForAnalysis[],
  windowStart: Date,
  windowEnd: Date
): TaskForAnalysis[] {
  return tasks.filter((t) => {
    const completed = t.completed_at ? new Date(t.completed_at).getTime() : 0;
    return completed >= windowStart.getTime() && completed <= windowEnd.getTime();
  });
}

/** Compute weekly accuracy for the most recent completed week. */
function weeklyAccuracyForLastWeek(tasks: TaskForAnalysis[]): { accuracy: number; taskCount: number } {
  const now = new Date();
  const { start, end } = getWeekWindow(now);
  const lastWeekEnd = new Date(start);
  lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);
  const lastWeekStart = new Date(lastWeekEnd);
  lastWeekStart.setDate(lastWeekStart.getDate() - 6);
  lastWeekStart.setHours(0, 0, 0, 0);
  lastWeekEnd.setHours(23, 59, 59, 999);

  const inWindow = tasksInWindow(tasks, lastWeekStart, lastWeekEnd);
  const accuracy = calculatePerTaskAccuracy(inWindow);
  return { accuracy, taskCount: inWindow.length };
}

/** Sum tracked hours (actual_seconds) for tasks in the list (caller filters to last week + scope). */
function trackedHoursFromTasks(tasks: TaskForAnalysis[]): number {
  const sec = tasks.reduce((sum, t) => sum + (t.actual_seconds ?? 0), 0);
  return Math.round((sec / 3600) * 100) / 100;
}

/** Compute tasks completed in the most recent week. */
function tasksCompletedLastWeek(tasks: TaskForAnalysis[]): number {
  const now = new Date();
  const { start } = getWeekWindow(now);
  const lastWeekEnd = new Date(start);
  lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);
  const lastWeekStart = new Date(lastWeekEnd);
  lastWeekStart.setDate(lastWeekStart.getDate() - 6);
  lastWeekStart.setHours(0, 0, 0, 0);
  lastWeekEnd.setHours(23, 59, 59, 999);

  return tasksInWindow(tasks, lastWeekStart, lastWeekEnd).length;
}

/** Filter tasks by project_id or tag_id if goal is scoped. */
function filterByScope(
  tasks: TaskForAnalysis[],
  goal: UserGoal
): TaskForAnalysis[] {
  if (goal.project_id) {
    return tasks.filter((t) => t.project_id === goal.project_id);
  }
  if (goal.tag_id) {
    return tasks.filter((t) =>
      (t.task_tags ?? []).some((tt) => tt && 'tag_id' in tt && tt.tag_id === goal.tag_id)
    );
  }
  return tasks;
}

export async function fetchActiveGoals(
  supabase: SupabaseClient,
  userId: string
): Promise<UserGoal[]> {
  const { data, error } = await supabase
    .from('user_goals')
    .select('id, type, target_value, target_unit, window_days, project_id, tag_id')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (error) {
    console.warn('[goals] Failed to fetch goals:', error.message);
    return [];
  }
  return (data ?? []) as UserGoal[];
}

export async function fetchRecentMilestones(
  supabase: SupabaseClient,
  userId: string
): Promise<{ milestone_type: string; achieved_at: string; metadata: unknown }[]> {
  const { data, error } = await supabase
    .from('user_milestones')
    .select('milestone_type, achieved_at, metadata')
    .eq('user_id', userId)
    .order('achieved_at', { ascending: false })
    .limit(5);

  if (error) {
    console.warn('[goals] Failed to fetch milestones:', error.message);
    return [];
  }
  return (data ?? []) as { milestone_type: string; achieved_at: string; metadata: unknown }[];
}

interface PendingCheckpoint {
  user_id: string;
  goal_id: string;
  window_start: string;
  window_end: string;
  achieved: boolean;
  actual_value: number;
  task_count: number;
}

interface PendingMilestone {
  user_id: string;
  milestone_type: string;
  achieved_at: string;
  metadata: unknown;
}

export interface ComputedCheckpoints {
  goalsSnapshot: unknown[];
  milestonesHit: string[];
  pendingCheckpoints: PendingCheckpoint[];
  pendingMilestones: PendingMilestone[];
}

/**
 * Computes goal checkpoints and milestones from task data — DB reads only, no writes.
 * Call saveCheckpointResults() after a successful credit transaction to persist the results.
 */
export async function computeCheckpoints(
  supabase: SupabaseClient,
  userId: string,
  goals: UserGoal[]
): Promise<ComputedCheckpoints> {
  const goalsSnapshot: { goal: UserGoal; met: boolean; actual: number; taskCount: number }[] = [];
  const milestonesHit: string[] = [];
  const pendingCheckpoints: PendingCheckpoint[] = [];
  const pendingMilestones: PendingMilestone[] = [];

  const now = new Date();
  const { start: weekStart } = getWeekWindow(now);
  const lastWeekEnd = new Date(weekStart);
  lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);
  const lastWeekStart = new Date(lastWeekEnd);
  lastWeekStart.setDate(lastWeekStart.getDate() - 6);
  lastWeekStart.setHours(0, 0, 0, 0);
  lastWeekEnd.setHours(23, 59, 59, 999);

  const tasksInLastWeek = await fetchTasksInWindow(supabase, userId, lastWeekStart, lastWeekEnd);

  for (const goal of goals) {
    const scoped = filterByScope(tasksInLastWeek, goal);
    let achieved = false;
    let actualValue = 0;
    let taskCount = 0;

    if (goal.type === 'accuracy' && goal.target_value != null) {
      const { accuracy, taskCount: count } = weeklyAccuracyForLastWeek(scoped);
      actualValue = accuracy;
      taskCount = count;
      achieved = accuracy >= goal.target_value;
    } else if (goal.type === 'cadence' && goal.target_value != null) {
      taskCount = tasksCompletedLastWeek(scoped);
      actualValue = taskCount;
      achieved = taskCount >= goal.target_value;
    } else if (goal.type === 'hours' && goal.target_value != null) {
      taskCount = scoped.length;
      actualValue = trackedHoursFromTasks(scoped);
      achieved = actualValue >= goal.target_value;
    }

    goalsSnapshot.push({
      goal: { id: goal.id, type: goal.type, target_value: goal.target_value, target_unit: goal.target_unit },
      met: achieved,
      actual: actualValue,
      taskCount,
    });

    const existing = await supabase
      .from('goal_checkpoints')
      .select('id')
      .eq('goal_id', goal.id)
      .gte('window_start', lastWeekStart.toISOString())
      .lte('window_end', lastWeekEnd.toISOString())
      .maybeSingle();

    if (!existing.data) {
      pendingCheckpoints.push({
        user_id: userId,
        goal_id: goal.id,
        window_start: lastWeekStart.toISOString(),
        window_end: lastWeekEnd.toISOString(),
        achieved,
        actual_value: actualValue,
        task_count: taskCount,
      });
    }

    if (achieved && goal.type === 'accuracy' && goal.target_value != null) {
      const milestoneType = `first_${goal.target_value}_accuracy`;
      const { data: existingMilestone } = await supabase
        .from('user_milestones')
        .select('id')
        .eq('user_id', userId)
        .eq('milestone_type', milestoneType)
        .maybeSingle();

      if (!existingMilestone) {
        milestonesHit.push(milestoneType);
        pendingMilestones.push({
          user_id: userId,
          milestone_type: milestoneType,
          achieved_at: new Date().toISOString(),
          metadata: { accuracy: actualValue, task_count: taskCount },
        });
      }
    }

    if (achieved && goal.type === 'cadence' && goal.target_value != null) {
      const milestoneType = `first_${goal.target_value}_tasks_week`;
      const { data: existingMilestone } = await supabase
        .from('user_milestones')
        .select('id')
        .eq('user_id', userId)
        .eq('milestone_type', milestoneType)
        .maybeSingle();

      if (!existingMilestone) {
        milestonesHit.push(milestoneType);
        pendingMilestones.push({
          user_id: userId,
          milestone_type: milestoneType,
          achieved_at: new Date().toISOString(),
          metadata: { task_count: taskCount },
        });
      }
    }

    if (achieved && goal.type === 'hours' && goal.target_value != null) {
      const hoursKey = String(goal.target_value).replace('.', 'p');
      const milestoneType = `first_${hoursKey}h_week`;
      const { data: existingMilestone } = await supabase
        .from('user_milestones')
        .select('id')
        .eq('user_id', userId)
        .eq('milestone_type', milestoneType)
        .maybeSingle();

      if (!existingMilestone) {
        milestonesHit.push(milestoneType);
        pendingMilestones.push({
          user_id: userId,
          milestone_type: milestoneType,
          achieved_at: new Date().toISOString(),
          metadata: { hours: actualValue, task_count: taskCount },
        });
      }
    }
  }

  return {
    goalsSnapshot: goalsSnapshot.map((g) => ({
      type: g.goal.type,
      target: g.goal.target_value,
      unit: g.goal.target_unit,
      met: g.met,
      actual: g.actual,
      taskCount: g.taskCount,
    })),
    milestonesHit,
    pendingCheckpoints,
    pendingMilestones,
  };
}

/** Writes computed checkpoint and milestone records after a successful credit transaction. */
/**
 * Last week's tracked hours + task count for a goal, from an in-memory task list.
 * Uses the same calendar window as computeCheckpoints (may under-count if the list is capped elsewhere).
 */
export function estimateHoursGoalProgress(
  tasks: TaskForAnalysis[],
  goal: UserGoal
): { hours: number; taskCount: number } {
  const now = new Date();
  const { start: weekStart } = getWeekWindow(now);
  const lastWeekEnd = new Date(weekStart);
  lastWeekEnd.setDate(lastWeekEnd.getDate() - 1);
  const lastWeekStart = new Date(lastWeekEnd);
  lastWeekStart.setDate(lastWeekStart.getDate() - 6);
  lastWeekStart.setHours(0, 0, 0, 0);
  lastWeekEnd.setHours(23, 59, 59, 999);

  const inWeek = tasksInWindow(tasks, lastWeekStart, lastWeekEnd);
  const scoped = filterByScope(inWeek, goal);
  return {
    hours: trackedHoursFromTasks(scoped),
    taskCount: scoped.length,
  };
}

export async function saveCheckpointResults(
  supabase: SupabaseClient,
  pending: Pick<ComputedCheckpoints, 'pendingCheckpoints' | 'pendingMilestones'>
): Promise<void> {
  for (const cp of pending.pendingCheckpoints) {
    const { error } = await supabase.from('goal_checkpoints').insert(cp);
    if (error) console.warn('[goals] Failed to insert checkpoint:', error.message);
  }
  for (const ms of pending.pendingMilestones) {
    const { error } = await supabase.from('user_milestones').insert(ms);
    if (error) console.warn('[goals] Failed to insert milestone:', error.message);
  }
}
