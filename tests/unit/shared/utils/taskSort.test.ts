import { describe, expect, it } from 'vitest';
import { sortTasksByOption } from '@shared/utils/taskSort';

const baseTasks = [
  { id: '1', created_at: '2026-02-20T10:00:00Z', estimated_minutes: 30 },
  { id: '2', created_at: '2026-02-21T10:00:00Z', estimated_minutes: 60 },
  { id: '3', created_at: '2026-02-19T10:00:00Z', estimated_minutes: 90 },
];

describe('sortTasksByOption', () => {
  it('sorts by newest first', () => {
    const sorted = sortTasksByOption([...baseTasks], 'newest');
    expect(sorted.map((t) => t.id)).toEqual(['2', '1', '3']);
  });

  it('sorts by oldest first', () => {
    const sorted = sortTasksByOption([...baseTasks], 'oldest');
    expect(sorted.map((t) => t.id)).toEqual(['3', '1', '2']);
  });

  it('sorts by duration (longest first)', () => {
    const sorted = sortTasksByOption([...baseTasks], 'duration');
    expect(sorted.map((t) => t.id)).toEqual(['3', '2', '1']);
  });

  it('does not mutate input', () => {
    const input = [...baseTasks];
    sortTasksByOption(input, 'newest');
    expect(input.map((t) => t.id)).toEqual(['1', '2', '3']);
  });
});
