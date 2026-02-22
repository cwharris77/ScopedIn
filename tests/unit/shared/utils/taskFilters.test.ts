import { TaskPriority } from '@shared/constants';
import { filterTasksByPriority } from '@shared/utils/taskFilters';

interface TaskLike {
  id: string;
  priority?: number | null;
}

function task(overrides: Partial<TaskLike> = {}): TaskLike {
  return { id: '1', priority: TaskPriority.medium, ...overrides };
}

describe('filterTasksByPriority', () => {
  it('returns all tasks when selectedPriorities is empty', () => {
    const tasks = [task({ priority: 1 }), task({ priority: 5 }), task({ priority: 10 })];
    const result = filterTasksByPriority(tasks, new Set());
    expect(result).toHaveLength(3);
    expect(result).toEqual(tasks);
  });

  it('returns only high-priority tasks when filter includes "high"', () => {
    const tasks = [
      task({ id: '1', priority: 1 }),
      task({ id: '2', priority: 5 }),
      task({ id: '3', priority: 10 }),
    ];
    const result = filterTasksByPriority(tasks, new Set(['high']));
    expect(result).toHaveLength(1);
    expect(result[0].priority).toBe(10);
  });

  it('returns high and medium tasks when both are selected', () => {
    const tasks = [
      task({ id: '1', priority: 1 }),
      task({ id: '2', priority: 5 }),
      task({ id: '3', priority: 10 }),
    ];
    const result = filterTasksByPriority(tasks, new Set(['high', 'medium']));
    expect(result).toHaveLength(2);
    expect(result.map((t) => t.priority).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([5, 10]);
  });

  it('treats null/undefined priority as medium when filter includes "medium"', () => {
    const tasks = [task({ id: '1', priority: null }), task({ id: '2', priority: undefined })];
    const result = filterTasksByPriority(tasks, new Set(['medium']));
    expect(result).toHaveLength(2);
  });
});
