import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { useCountdown } from '@shared/hooks/useCountdown';

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts at 0 and does not tick until startCountdown is called', () => {
    const { result } = renderHook(() => useCountdown(60));
    expect(result.current[0]).toBe(0);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current[0]).toBe(0);
  });

  it('counts down from initialSeconds when startCountdown is called', () => {
    const { result } = renderHook(() => useCountdown(60));
    act(() => {
      result.current[1]();
    });
    expect(result.current[0]).toBe(60);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(59);

    act(() => {
      vi.advanceTimersByTime(59000);
    });
    expect(result.current[0]).toBe(0);
  });

  it('accepts initialValue for persisted state', () => {
    const { result } = renderHook(() => useCountdown(60, 30));
    expect(result.current[0]).toBe(30);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(29);
  });

  it('calls onReachZero when countdown reaches 0', () => {
    const onReachZero = vi.fn();
    const { result } = renderHook(() =>
      useCountdown(3, { initialValue: 2, onReachZero })
    );
    expect(result.current[0]).toBe(2);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(1);
    expect(onReachZero).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current[0]).toBe(0);
    expect(onReachZero).toHaveBeenCalledTimes(1);
  });
});
