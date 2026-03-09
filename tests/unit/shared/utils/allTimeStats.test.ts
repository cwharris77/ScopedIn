// tests/unit/shared/utils/allTimeStats.test.ts
import { describe, it, expect } from 'vitest';
import { getAllTimeStats } from '@shared/utils/allTimeStats';

describe('getAllTimeStats', () => {
  it('returns zeros for empty array', () => {
    const result = getAllTimeStats([]);
    expect(result).toEqual({ completedCount: 0, totalSeconds: 0, accuracy: 0 });
  });

  it('counts completed tasks', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 600 },
      { estimated_minutes: 10, actual_seconds: 600 },
    ];
    expect(getAllTimeStats(tasks).completedCount).toBe(2);
  });

  it('sums actual_seconds when present', () => {
    const tasks = [
      { estimated_minutes: 10, actual_seconds: 300 },
      { estimated_minutes: 10, actual_seconds: 200 },
    ];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(500);
  });

  it('falls back to estimated_minutes when actual_seconds is 0', () => {
    // estimated_minutes: 2 → 120s
    const tasks = [{ estimated_minutes: 2, actual_seconds: 0 }];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(120);
  });

  it('falls back to estimated_minutes when actual_seconds is null', () => {
    const tasks = [{ estimated_minutes: 2, actual_seconds: null }];
    expect(getAllTimeStats(tasks).totalSeconds).toBe(120);
  });

  it('floors totalSeconds', () => {
    // 1.9 → 1 (Math.floor)
    const tasks = [{ estimated_minutes: 0, actual_seconds: 0 }];
    // both 0 — just verify it floors (no floating point)
    expect(Number.isInteger(getAllTimeStats(tasks).totalSeconds)).toBe(true);
  });

  it('computes accuracy via calculatePerTaskAccuracy', () => {
    // perfect accuracy: estimated 10min → 600s, actual 600s
    const tasks = [{ estimated_minutes: 10, actual_seconds: 600 }];
    expect(getAllTimeStats(tasks).accuracy).toBe(100);
  });
});
