import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { getDateRangeForPeriod } from '@shared/utils/dateRange';

describe('getDateRangeForPeriod', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('returns week range (7 days)', () => {
    const { start, end } = getDateRangeForPeriod('week');
    expect(end.getTime()).toBe(new Date('2026-02-21T12:00:00Z').getTime());
    expect(start.getTime()).toBe(new Date('2026-02-14T12:00:00Z').getTime());
  });
  it('returns month range (30 days)', () => {
    const { start } = getDateRangeForPeriod('month');
    expect(start.getTime()).toBe(new Date('2026-01-22T12:00:00Z').getTime());
  });
  it('returns year range (365 days)', () => {
    const { start } = getDateRangeForPeriod('year');
    expect(start.getTime()).toBe(new Date('2025-02-21T12:00:00Z').getTime());
  });
});
