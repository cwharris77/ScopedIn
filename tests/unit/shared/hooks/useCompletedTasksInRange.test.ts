import { renderHook, act, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useCompletedTasksInRange } from '@shared/hooks/useCompletedTasksInRange';
import type { DateRangeOption } from '@shared/utils/dateRange';

const mockFetchCompletedTasksInRange = vi.fn();

vi.mock('@shared/utils/fetchCompletedTasksInRange', () => ({
  fetchCompletedTasksInRange: (...args: unknown[]) =>
    mockFetchCompletedTasksInRange(...args),
}));

const mockSupabase = {} as never;

describe('useCompletedTasksInRange', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
    mockFetchCompletedTasksInRange.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('filters week range in-memory without fetching', () => {
    const completedTasks = [
      { id: '1', completed_at: '2026-02-20T10:00:00Z' }, // in range
      { id: '2', completed_at: '2026-02-10T10:00:00Z' }, // before range
      { id: '3', completed_at: '2026-02-22T10:00:00Z' }, // after range (future)
    ];
    const { result } = renderHook(
      () =>
        useCompletedTasksInRange(completedTasks, 'week', {
          supabase: mockSupabase,
          userId: 'user-1',
        }),
      { wrapper: createQueryWrapper() }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0]?.id).toBe('1');
    expect(mockFetchCompletedTasksInRange).not.toHaveBeenCalled();
  });

  it('filters month range in-memory without fetching', () => {
    const completedTasks = [
      { id: '1', completed_at: '2026-02-15T10:00:00Z' },
      { id: '2', completed_at: '2026-01-01T10:00:00Z' },
    ];
    const { result } = renderHook(
      () =>
        useCompletedTasksInRange(completedTasks, 'month', {
          supabase: mockSupabase,
          userId: 'user-1',
        }),
      { wrapper: createQueryWrapper() }
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0]?.id).toBe('1');
    expect(mockFetchCompletedTasksInRange).not.toHaveBeenCalled();
  });

  it('fetches for year range when userId is defined', async () => {
    vi.useRealTimers();
    const fetchedTasks = [{ id: 'f1', completed_at: '2026-01-15T10:00:00Z' }];
    mockFetchCompletedTasksInRange.mockResolvedValue(fetchedTasks);

    const { result } = renderHook(
      () =>
        useCompletedTasksInRange([], 'year', {
          supabase: mockSupabase,
          userId: 'user-1',
        }),
      { wrapper: createQueryWrapper() }
    );

    expect(result.current.loading).toBe(true);
    expect(result.current.tasks).toEqual([]);

    await waitFor(
      () => {
        expect(result.current.loading).toBe(false);
      },
      { timeout: 2000 }
    );

    expect(result.current.tasks).toEqual(fetchedTasks);
    expect(mockFetchCompletedTasksInRange).toHaveBeenCalledWith(
      mockSupabase,
      'user-1',
      'year'
    );
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
  });

  it('does not fetch when userId is undefined for year range', async () => {
    vi.useRealTimers();

    const { result } = renderHook(
      () =>
        useCompletedTasksInRange([], 'year', {
          supabase: mockSupabase,
          userId: undefined,
        }),
      { wrapper: createQueryWrapper() }
    );

    await waitFor(
      () => {
        expect(result.current.loading).toBe(false);
      },
      { timeout: 2000 }
    );

    expect(result.current.tasks).toEqual([]);
    expect(mockFetchCompletedTasksInRange).not.toHaveBeenCalled();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
  });

  it('returns empty array and loading false when year fetch fails', async () => {
    vi.useRealTimers();
    mockFetchCompletedTasksInRange.mockRejectedValue(new Error('Network error'));
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(
      () =>
        useCompletedTasksInRange([], 'year', {
          supabase: mockSupabase,
          userId: 'user-1',
        }),
      { wrapper: createQueryWrapper() }
    );

    await waitFor(
      () => {
        expect(result.current.loading).toBe(false);
      },
      { timeout: 2000 }
    );

    expect(result.current.tasks).toEqual([]);
    consoleSpy.mockRestore();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-21T12:00:00Z'));
  });
});
