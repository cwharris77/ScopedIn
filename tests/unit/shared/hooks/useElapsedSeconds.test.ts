// tests/unit/shared/hooks/useElapsedSeconds.test.ts
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useElapsedSeconds } from '@shared/hooks/useElapsedSeconds';

const BASE_TIME = 1_700_000_000_000; // arbitrary fixed timestamp

function makeTask(overrides: {
  status?: string;
  actual_seconds?: number | null;
  started_at?: string | null;
}) {
  return {
    status: overrides.status ?? 'pending',
    actual_seconds: overrides.actual_seconds ?? null,
    started_at: overrides.started_at ?? null,
  };
}

describe('useElapsedSeconds', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(BASE_TIME);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns 0 when task is pending and has no actual_seconds', () => {
    const task = makeTask({ status: 'pending' });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(0);
  });

  it('returns actual_seconds when task is completed', () => {
    const task = makeTask({ status: 'completed', actual_seconds: 300 });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(300);
  });

  it('returns actual_seconds when task is paused', () => {
    const task = makeTask({ status: 'pending', actual_seconds: 120 });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(120);
  });

  it('returns live elapsed when task is running', () => {
    const startedAt = new Date(BASE_TIME - 60_000).toISOString(); // started 60s ago
    const task = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));
    // 0 base + 60s live delta
    expect(result.current).toBe(60);
  });

  it('accumulates actual_seconds with live delta when running', () => {
    const startedAt = new Date(BASE_TIME - 30_000).toISOString(); // started 30s ago
    const task = makeTask({ status: 'running', actual_seconds: 100, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));
    expect(result.current).toBe(130);
  });

  it('ticks every second while running', async () => {
    const startedAt = new Date(BASE_TIME).toISOString();
    const task = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result } = renderHook(() => useElapsedSeconds(task));

    expect(result.current).toBe(0);

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(result.current).toBe(3);
  });

  it('stops ticking when task becomes non-running', async () => {
    const startedAt = new Date(BASE_TIME).toISOString();
    const runningTask = makeTask({ status: 'running', actual_seconds: 0, started_at: startedAt });
    const { result, rerender } = renderHook(({ task }) => useElapsedSeconds(task), {
      initialProps: { task: runningTask },
    });

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current).toBe(2);

    const pausedTask = makeTask({ status: 'pending', actual_seconds: 2, started_at: null });
    rerender({ task: pausedTask });

    await act(async () => {
      vi.advanceTimersByTime(5000);
    });

    // Stopped at 2, not advancing
    expect(result.current).toBe(2);
  });
});
