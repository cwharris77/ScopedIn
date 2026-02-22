import { describe, expect, it } from 'vitest';
import { filterTasksBySearchQuery } from '@shared/utils/taskSearch';

const tasks = [
  { id: '1', name: 'Fix login bug', description: 'User cannot sign in' },
  { id: '2', name: 'Add dark mode', description: null },
  { id: '3', name: 'Refactor API', description: 'Improve auth flow' },
];

describe('filterTasksBySearchQuery', () => {
  it('returns all tasks when query is empty', () => {
    const result = filterTasksBySearchQuery(tasks, '');
    expect(result.map((t) => t.id)).toEqual(['1', '2', '3']);
  });

  it('returns all tasks when query is whitespace only', () => {
    const result = filterTasksBySearchQuery(tasks, '   ');
    expect(result.map((t) => t.id)).toEqual(['1', '2', '3']);
  });

  it('matches task by name (case insensitive)', () => {
    const result = filterTasksBySearchQuery(tasks, 'login');
    expect(result.map((t) => t.id)).toEqual(['1']);
  });

  it('matches task by description (case insensitive)', () => {
    const result = filterTasksBySearchQuery(tasks, 'auth');
    expect(result.map((t) => t.id)).toEqual(['3']);
  });

  it('matches partial word in name', () => {
    const result = filterTasksBySearchQuery(tasks, 'dark');
    expect(result.map((t) => t.id)).toEqual(['2']);
  });

  it('returns empty when no match', () => {
    const result = filterTasksBySearchQuery(tasks, 'xyz');
    expect(result).toEqual([]);
  });

  it('does not mutate input', () => {
    const input = [...tasks];
    filterTasksBySearchQuery(input, 'login');
    expect(input.map((t) => t.id)).toEqual(['1', '2', '3']);
  });
});
