import { type TaskPriorityName } from '@shared/constants';
import { getPriorityName } from '@shared/services/calendar/service';

export interface TaskWithPriority {
  priority?: number | null;
  [key: string]: unknown;
}

/**
 * Filter tasks by priority. When selectedPriorities is empty, returns all tasks.
 * Treats null/undefined priority as medium (consistent with getPriorityName).
 */
export function filterTasksByPriority<T extends TaskWithPriority>(
  tasks: T[],
  selectedPriorities: ReadonlySet<TaskPriorityName>
): T[] {
  if (selectedPriorities.size === 0) return tasks;
  return tasks.filter((t) => {
    const name = getPriorityName(t.priority) as TaskPriorityName;
    return selectedPriorities.has(name);
  });
}
