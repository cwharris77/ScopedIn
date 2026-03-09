// shared/utils/allTimeStats.ts
import { calculatePerTaskAccuracy, type TaskForAccuracy } from './accuracy';

export interface AllTimeStats {
  completedCount: number;
  totalSeconds: number;
  accuracy: number;
}

export function getAllTimeStats(tasks: TaskForAccuracy[]): AllTimeStats {
  const completedCount = tasks.length;
  const totalSeconds = Math.floor(
    tasks.reduce((sum, t) => {
      const actual = Number(t.actual_seconds) || 0;
      const estimated = (Number(t.estimated_minutes) || 0) * 60;
      return sum + (actual > 0 ? actual : estimated);
    }, 0)
  );
  const accuracy = calculatePerTaskAccuracy(tasks);
  return { completedCount, totalSeconds, accuracy };
}
