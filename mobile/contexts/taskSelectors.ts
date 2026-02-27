/**
 * Memoized selector hooks for task subsets.
 *
 * Use these in screens that only care about a specific slice of the task list
 * (analytics, digest cards, goal screens) so the memoized result only changes
 * when the relevant subset actually changes.
 */

import { TASK_STATUS } from '@/constants/tasks';
import { useMemo } from 'react';
import { useTasks } from './TasksContext';

export function useActiveTasks() {
  const { tasks } = useTasks();
  return useMemo(() => tasks.filter((t) => t.status !== TASK_STATUS.COMPLETED), [tasks]);
}

export function useCompletedTasks() {
  const { tasks } = useTasks();
  return useMemo(() => tasks.filter((t) => t.status === TASK_STATUS.COMPLETED), [tasks]);
}
