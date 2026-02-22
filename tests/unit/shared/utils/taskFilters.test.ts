import { TaskPriority, type TaskPriorityName } from '@shared/constants';
import { filterTasksByPriority } from '@shared/utils/taskFilters';

interface TaskLike {
  id: string;
  priority?: number | null;
}

function task(overrides: Partial<TaskLike> = {}): TaskLike {
  return { id: '1', priority: TaskPriority.medium, ...overrides };
}

describe('filterTasksByPriority', () => {
  it('returns all tasks when priority filter is null', () => {
    const tasks = [task({ priority: 1 }), task({ priority: 5 }), task({ priority: 10 })];
    const result = filterTasksByPriority(tasks, null);
    expect(result).toHaveLength(3);
    expect(result).toEqual(tasks);
  });

  it('returns only high-priority tasks when filter is "high"', () => {
    const tasks = [
      task({ id: '1', priority: 1 }),
      task({ id: '2', priority: 5 }),
      task({ id: '3', priority: 10 }),
    ];
    const result = filterTasksByPriority(tasks, 'high');
    expect(result).toHaveLength(1);
    expect(result[0].priority).toBe(10);
  });

  it('returns only medium-priority tasks when filter is "medium"', () => {
    const tasks = [
      task({ id: '1', priority: 1 }),
      task({ id: '2', priority: 5 }),
      task({ id: '3', priority: 10 }),
    ];
    const result = filterTasksByPriority(tasks, 'medium');
    expect(result).toHaveLength(1);
    expect(result[0].priority).toBe(5);
  });

  it('returns only low-priority tasks when filter is "low"', () => {
    const tasks = [
      task({ id: '1', priority: 1 }),
      task({ id: '2', priority: 5 }),
      task({ id: '3', priority: 10 }),
    ];
    const result = filterTasksByPriority(tasks, 'low');
    expect(result).toHaveLength(1);
    expect(result[0].priority).toBe(1);
  });

  it('treats null/undefined priority as medium when filter is "medium"', () => {
    const tasks = [task({ id: '1', priority: null }), task({ id: '2', priority: undefined })];
    const result = filterTasksByPriority(tasks, 'medium');
    expect(result).toHaveLength(2);
  });
});
