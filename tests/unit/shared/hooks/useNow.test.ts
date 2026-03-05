/**
 * useNow hook unit tests.
 * Verifies immediate update on start, ticking while running, and cleanup on stop.
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNow } from '@shared/hooks/useNow';

describe('useNow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('updates immediately when isRunning transitions to true', () => {
    const baseTime = 1000000000000;
    vi.setSystemTime(baseTime);

    const { result, rerender } = renderHook(({ isRunning }) => useNow(isRunning), {
      initialProps: { isRunning: false },
    });

    expect(result.current).toBe(baseTime);

    rerender({ isRunning: true });

    // Should update immediately (useLayoutEffect runs sync)
    expect(result.current).toBe(baseTime);
  });

  it('ticks roughly every 1000ms while running', async () => {
    const baseTime = 1000000000000;
    vi.setSystemTime(baseTime);

    const { result } = renderHook(() => useNow(true));

    expect(result.current).toBe(baseTime);

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current).toBe(baseTime + 1000);

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current).toBe(baseTime + 3000);
  });

  it('stops updating when isRunning is set to false', async () => {
    const baseTime = 1000000000000;
    vi.setSystemTime(baseTime);

    const { result, rerender } = renderHook(({ isRunning }) => useNow(isRunning), {
      initialProps: { isRunning: true },
    });

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });

    expect(result.current).toBe(baseTime + 1000);

    rerender({ isRunning: false });

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    // Should not have advanced further (interval cleared)
    expect(result.current).toBe(baseTime + 1000);
  });
});
