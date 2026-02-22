import { TaskPriority, type TaskPriorityName } from '@shared/constants';

export interface TaskWithPriority {
  priority?: number | null;
  [key: string]: unknown;
}

const MEDIUM_VALUE = TaskPriority.medium;

/**
 * Filter tasks by priority. When filter is null, returns all tasks.
 * Treats null/undefined priority as medium (consistent with getPriorityName).
 */
export function filterTasksByPriority<T extends TaskWithPriority>(
  tasks: T[],
  priority: TaskPriorityName | null
): T[] {
  if (!priority) return tasks;
  const value = TaskPriority[priority];
  return tasks.filter((t) => {
    const p = t.priority ?? MEDIUM_VALUE;
    return p === value;
  });
}
