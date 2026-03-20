import { describe, expect, it } from 'vitest';
import {
  listTaskFormErrors,
  taskFormErrorFieldLabel,
  type TaskFormErrorKey,
} from '@shared/utils/taskFormErrors';

describe('listTaskFormErrors', () => {
  it('returns title, dueDate, hoursStr in stable order with non-empty messages only', () => {
    expect(
      listTaskFormErrors({
        hoursStr: { message: 'Too long' },
        title: { message: 'Please enter a task title' },
        dueDate: { message: 'Set a due date when using repeats.' },
      })
    ).toEqual([
      { key: 'title', message: 'Please enter a task title' },
      { key: 'dueDate', message: 'Set a due date when using repeats.' },
      { key: 'hoursStr', message: 'Too long' },
    ]);
  });

  it('skips empty or missing messages', () => {
    expect(
      listTaskFormErrors({
        title: { message: '' },
        dueDate: {},
        hoursStr: { message: 'x' },
      })
    ).toEqual([{ key: 'hoursStr', message: 'x' }]);
  });
});

describe('taskFormErrorFieldLabel', () => {
  it('returns a label for each error key', () => {
    const keys: TaskFormErrorKey[] = ['title', 'dueDate', 'hoursStr'];
    for (const k of keys) {
      expect(taskFormErrorFieldLabel(k).length).toBeGreaterThan(0);
    }
  });
});
