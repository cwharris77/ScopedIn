import { getElapsedSecondsWithNow, type TaskElapsedInput } from '../utils/time';
import { useNow } from './useNow';

export function useElapsedSeconds(task: TaskElapsedInput): number {
  const isRunning = task.status === 'running' && !!task.started_at;
  const now = useNow(isRunning);
  return getElapsedSecondsWithNow(task, now);
}
