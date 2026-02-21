import { calculatePerTaskAccuracy, type TaskForAccuracy } from './accuracy';

interface TaskWithDate extends TaskForAccuracy {
  completed_at?: string | null;
}

/**
 * Get Monday 00:00:00 of the week containing the given date (ISO week, Monday start).
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = (day + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Get Sunday 23:59:59.999 of the week containing the given date.
 */
function getWeekEnd(date: Date): Date {
  const start = getWeekStart(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

/**
 * Filter tasks to those completed within the current ISO week (Monday–Sunday).
 */
export function getTasksForCurrentWeek(tasks: TaskWithDate[]): TaskWithDate[] {
  const now = new Date();
  const start = getWeekStart(now);
  const end = getWeekEnd(now);
  const startMs = start.getTime();
  const endMs = end.getTime();

  return tasks.filter((t) => {
    if (!t.completed_at) return false;
    const ms = new Date(t.completed_at).getTime();
    return ms >= startMs && ms <= endMs;
  });
}

export interface WeeklyDigestStats {
  taskCount: number;
  accuracy: number;
  totalSeconds: number;
  weekLabel: string;
}

/**
 * Compute digest stats for tasks completed in the current week.
 */
export function getWeeklyDigestStats(tasks: TaskWithDate[]): WeeklyDigestStats {
  const weekTasks = getTasksForCurrentWeek(tasks);
  const now = new Date();
  const start = getWeekStart(now);
  const end = getWeekEnd(now);
  const weekLabel = `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return {
    taskCount: weekTasks.length,
    accuracy: weekTasks.length > 0 ? calculatePerTaskAccuracy(weekTasks) : 0,
    totalSeconds: weekTasks.reduce(
      (sum, t) =>
        sum +
        (t.actual_seconds && t.actual_seconds > 0
          ? t.actual_seconds
          : (t.estimated_minutes ?? 0) * 60),
      0
    ),
    weekLabel,
  };
}
