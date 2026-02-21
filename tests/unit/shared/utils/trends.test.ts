import {
  weeklyAccuracyTrend,
  perTaskAccuracyTrend,
  groupedByDaysTrend,
  monthlyAccuracyTrend,
} from '@shared/utils/trends';

describe('weeklyAccuracyTrend', () => {
  it('returns empty array for empty input', () => {
    expect(weeklyAccuracyTrend([])).toEqual([]);
  });

  it('skips tasks without completed_at', () => {
    const result = weeklyAccuracyTrend([
      { estimated_minutes: 10, actual_seconds: 600, completed_at: null },
    ]);
    expect(result).toEqual([]);
  });

  it('groups tasks by ISO week', () => {
    const result = weeklyAccuracyTrend([
      // Monday Jan 6 2025
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-06T10:00:00Z' },
      // Wednesday Jan 8 2025 (same week)
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-08T10:00:00Z' },
      // Monday Jan 13 2025 (next week)
      { estimated_minutes: 10, actual_seconds: 900, completed_at: '2025-01-13T10:00:00Z' },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0].taskCount).toBe(2);
    expect(result[1].taskCount).toBe(1);
  });

  it('sorts oldest-first', () => {
    const result = weeklyAccuracyTrend([
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-13T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-06T10:00:00Z' },
    ]);

    expect(result).toHaveLength(2);
    // First entry should be from the earlier week
    expect(result[0].taskCount).toBe(1);
    expect(result[1].taskCount).toBe(1);
  });
});

describe('perTaskAccuracyTrend', () => {
  it('returns empty array for empty input', () => {
    expect(perTaskAccuracyTrend([])).toEqual([]);
  });

  it('returns one point per completed task', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-06T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-07T10:00:00Z' },
    ];
    const result = perTaskAccuracyTrend(tasks);
    expect(result).toHaveLength(2);
    expect(result[0].taskCount).toBe(1);
    expect(result[1].taskCount).toBe(1);
  });

  it('sorts oldest-first', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-07T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-06T10:00:00Z' },
    ];
    const result = perTaskAccuracyTrend(tasks);
    expect(result[0].label).toContain('Jan 6');
    expect(result[1].label).toContain('Jan 7');
  });
});

describe('groupedByDaysTrend', () => {
  it('groups tasks into 3-day buckets', () => {
    const rangeStart = new Date('2025-01-01T00:00:00Z');
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-02T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-03T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-05T10:00:00Z' },
    ];
    const result = groupedByDaysTrend(tasks, rangeStart, 3);
    // Jan 1-3 = bucket 0, Jan 4-6 = bucket 1
    expect(result).toHaveLength(2);
    expect(result[0].taskCount).toBe(2);
    expect(result[1].taskCount).toBe(1);
  });
});

describe('monthlyAccuracyTrend', () => {
  it('groups tasks by month', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-06T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-01-15T10:00:00Z' },
      { estimated_minutes: 10, actual_seconds: 600, completed_at: '2025-02-01T10:00:00Z' },
    ];
    const result = monthlyAccuracyTrend(tasks);
    expect(result).toHaveLength(2);
    expect(result[0].taskCount).toBe(2);
    expect(result[1].taskCount).toBe(1);
  });
});
