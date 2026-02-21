import { calculatePerTaskAccuracy, type TaskForAccuracy } from './accuracy';

export interface TrendPoint {
  label: string;
  accuracy: number;
  taskCount: number;
}

interface TaskWithDate extends TaskForAccuracy {
  completed_at?: string | null;
}

/**
 * Group completed tasks by ISO week and compute accuracy per week.
 * Returns points sorted oldest-to-newest.
 */
export function weeklyAccuracyTrend(tasks: TaskWithDate[]): TrendPoint[] {
  const withDates = tasks.filter((t) => t.completed_at);

  const byWeek = new Map<string, TaskWithDate[]>();
  for (const task of withDates) {
    const date = new Date(task.completed_at!);
    // Get Monday of the week
    const day = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - ((day + 6) % 7));
    const key = monday.toISOString().slice(0, 10);
    const group = byWeek.get(key) || [];
    group.push(task);
    byWeek.set(key, group);
  }

  return Array.from(byWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([weekStart, weekTasks]) => {
      const date = new Date(weekStart);
      const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        label,
        accuracy: calculatePerTaskAccuracy(weekTasks),
        taskCount: weekTasks.length,
      };
    });
}

/**
 * One point per task. Each point shows that task's scoping accuracy.
 */
export function perTaskAccuracyTrend(tasks: TaskWithDate[]): TrendPoint[] {
  const sorted = [...tasks]
    .filter((t) => t.completed_at)
    .sort((a, b) => new Date(a.completed_at!).getTime() - new Date(b.completed_at!).getTime());

  return sorted.map((task) => {
    const date = new Date(task.completed_at!);
    const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      label,
      accuracy: calculatePerTaskAccuracy([task]),
      taskCount: 1,
    };
  });
}

/**
 * Group tasks into fixed N-day buckets from rangeStart.
 * Returns one point per bucket that has tasks.
 */
export function groupedByDaysTrend(
  tasks: TaskWithDate[],
  rangeStart: Date,
  daysPerGroup: number
): TrendPoint[] {
  const withDates = tasks.filter((t) => t.completed_at);
  const rangeStartMs = rangeStart.getTime();
  const msPerGroup = daysPerGroup * 24 * 60 * 60 * 1000;

  const byBucket = new Map<number, TaskWithDate[]>();
  for (const task of withDates) {
    const taskMs = new Date(task.completed_at!).getTime();
    const bucketIndex = Math.floor((taskMs - rangeStartMs) / msPerGroup);
    const group = byBucket.get(bucketIndex) || [];
    group.push(task);
    byBucket.set(bucketIndex, group);
  }

  return Array.from(byBucket.entries())
    .sort(([a], [b]) => a - b)
    .map(([bucketIndex, groupTasks]) => {
      const bucketStart = new Date(rangeStartMs + bucketIndex * msPerGroup);
      const label = bucketStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        label,
        accuracy: calculatePerTaskAccuracy(groupTasks),
        taskCount: groupTasks.length,
      };
    });
}

/**
 * Group completed tasks by month and compute accuracy per month.
 * Returns points sorted oldest-to-newest.
 */
export function monthlyAccuracyTrend(tasks: TaskWithDate[]): TrendPoint[] {
  const withDates = tasks.filter((t) => t.completed_at);

  const byMonth = new Map<string, TaskWithDate[]>();
  for (const task of withDates) {
    const date = new Date(task.completed_at!);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const group = byMonth.get(key) || [];
    group.push(task);
    byMonth.set(key, group);
  }

  return Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, monthTasks]) => {
      const [y, m] = monthKey.split('-').map(Number);
      const date = new Date(y, m - 1, 1);
      const label = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      return {
        label,
        accuracy: calculatePerTaskAccuracy(monthTasks),
        taskCount: monthTasks.length,
      };
    });
}
