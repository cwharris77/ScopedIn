import {
  getTasksForCurrentWeek,
  getWeeklyDigestStats,
  type WeeklyDigestStats,
} from '@shared/utils/weeklyDigest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('weeklyDigest', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('getTasksForCurrentWeek returns empty for empty input', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z')); // Saturday
    expect(getTasksForCurrentWeek([])).toEqual([]);
  });

  it('getTasksForCurrentWeek filters tasks to current week', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z')); // Sat Feb 21
    const tasks = [
      { id: '1', completed_at: '2026-02-20T10:00:00Z', actual_seconds: 60, estimated_minutes: 1 },
      { id: '2', completed_at: '2026-02-10T10:00:00Z', actual_seconds: 60, estimated_minutes: 1 },
    ];
    const result = getTasksForCurrentWeek(tasks);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('1');
  });

  it('getTasksForCurrentWeek skips tasks without completed_at', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
    const tasks = [{ id: '1', completed_at: null, actual_seconds: 60, estimated_minutes: 1 }];
    expect(getTasksForCurrentWeek(tasks)).toEqual([]);
  });

  it('getWeeklyDigestStats returns stats for current week tasks', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
    const tasks = [
      {
        id: '1',
        completed_at: '2026-02-20T10:00:00Z',
        actual_seconds: 600,
        estimated_minutes: 10,
      },
    ];
    const result: WeeklyDigestStats = getWeeklyDigestStats(tasks);
    expect(result.taskCount).toBe(1);
    expect(result.accuracy).toBe(100);
    expect(result.totalSeconds).toBe(600);
    expect(result.weekLabel).toMatch(/Feb.*\d+.*–.*Feb.*\d+.*2026/);
  });

  it('getWeeklyDigestStats returns 0 accuracy when no tasks', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
    const result = getWeeklyDigestStats([]);
    expect(result.taskCount).toBe(0);
    expect(result.accuracy).toBe(0);
    expect(result.totalSeconds).toBe(0);
  });

  it('getWeeklyDigestStats uses estimated_minutes when actual_seconds is 0', () => {
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
    const tasks = [
      {
        id: '1',
        completed_at: '2026-02-20T10:00:00Z',
        actual_seconds: 0,
        estimated_minutes: 30,
      },
    ];
    const result = getWeeklyDigestStats(tasks);
    expect(result.totalSeconds).toBe(1800);
  });
});
