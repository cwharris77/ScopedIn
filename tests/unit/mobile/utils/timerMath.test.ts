import { calcElapsedSeconds } from '../../../../mobile/utils/timerMath';

describe('calcElapsedSeconds', () => {
  it('returns 0 when started_at is null', () => {
    expect(calcElapsedSeconds(null, 0)).toBe(0);
  });

  it('adds elapsed time to existing actual_seconds', () => {
    const startedAt = new Date(Date.now() - 60_000).toISOString(); // 60s ago
    const result = calcElapsedSeconds(startedAt, 30);
    expect(result).toBeGreaterThanOrEqual(89);
    expect(result).toBeLessThanOrEqual(91);
  });

  it('handles zero actual_seconds', () => {
    const startedAt = new Date(Date.now() - 10_000).toISOString();
    const result = calcElapsedSeconds(startedAt, 0);
    expect(result).toBeGreaterThanOrEqual(9);
    expect(result).toBeLessThanOrEqual(11);
  });
});
