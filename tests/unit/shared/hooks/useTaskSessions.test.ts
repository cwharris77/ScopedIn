/**
 * Comprehensive tests for useTaskSessions hook
 * Tests fetching, loading states, and error handling for task sessions
 */

import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useTaskSessions, type TaskSession } from '@shared/hooks/useTaskSessions';

const mockSupabaseClient = () => {
  const mockChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: null, error: null }),
  };

  return {
    from: vi.fn().mockReturnValue(mockChain),
    _chain: mockChain,
  };
};

describe('useTaskSessions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with empty sessions and loading false when taskId is null', () => {
    const supabase = mockSupabaseClient() as any;
    const { result } = renderHook(() => useTaskSessions(supabase, null), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('initializes with empty sessions when taskId is undefined', () => {
    const supabase = mockSupabaseClient() as any;
    const { result } = renderHook(() => useTaskSessions(supabase, undefined), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('fetches sessions when taskId is provided', async () => {
    const mockSessions: TaskSession[] = [
      {
        id: 'session-1',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T10:00:00Z',
        ended_at: '2024-01-15T11:00:00Z',
      },
      {
        id: 'session-2',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T12:00:00Z',
        ended_at: null,
      },
    ];

    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: mockSessions, error: null });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    // Initially loading
    expect(result.current.loading).toBe(true);

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.sessions).toEqual(mockSessions);
    expect(result.current.error).toBeNull();
    expect(supabase.from).toHaveBeenCalledWith('task_sessions');
    expect(supabase._chain.select).toHaveBeenCalledWith('*');
    expect(supabase._chain.eq).toHaveBeenCalledWith('task_id', 'task-123');
    expect(supabase._chain.order).toHaveBeenCalledWith('started_at', { ascending: true });
  });

  it('sets error when query fails', async () => {
    const mockError = new Error('Database error');
    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: null, error: mockError });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.error).toEqual(mockError);
  });

  it('clears sessions and error when taskId becomes null', async () => {
    const mockSessions: TaskSession[] = [
      {
        id: 'session-1',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T10:00:00Z',
        ended_at: '2024-01-15T11:00:00Z',
      },
    ];

    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: mockSessions, error: null });

    const { result, rerender } = renderHook(
      ({ taskId }) => useTaskSessions(supabase, taskId),
      {
        wrapper: createQueryWrapper(),
        initialProps: { taskId: 'task-123' },
      }
    );

    await waitFor(() => {
      expect(result.current.sessions).toEqual(mockSessions);
    });

    // Change taskId to null
    rerender({ taskId: null });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('refetches sessions when refetch is called', async () => {
    const initialSessions: TaskSession[] = [
      {
        id: 'session-1',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T10:00:00Z',
        ended_at: '2024-01-15T11:00:00Z',
      },
    ];

    const updatedSessions: TaskSession[] = [
      ...initialSessions,
      {
        id: 'session-2',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T12:00:00Z',
        ended_at: null,
      },
    ];

    const supabase = mockSupabaseClient() as any;
    supabase._chain.order
      .mockResolvedValueOnce({ data: initialSessions, error: null })
      .mockResolvedValueOnce({ data: updatedSessions, error: null });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.sessions).toEqual(initialSessions);
    });

    // Call refetch
    await result.current.refetch();

    await waitFor(() => {
      expect(result.current.sessions).toEqual(updatedSessions);
    });
  });

  it('handles empty sessions array', async () => {
    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: [], error: null });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('refetches when taskId changes', async () => {
    const sessions1: TaskSession[] = [
      {
        id: 'session-1',
        task_id: 'task-123',
        user_id: 'user-1',
        started_at: '2024-01-15T10:00:00Z',
        ended_at: '2024-01-15T11:00:00Z',
      },
    ];

    const sessions2: TaskSession[] = [
      {
        id: 'session-2',
        task_id: 'task-456',
        user_id: 'user-1',
        started_at: '2024-01-15T12:00:00Z',
        ended_at: null,
      },
    ];

    const supabase = mockSupabaseClient() as any;
    supabase._chain.order
      .mockResolvedValueOnce({ data: sessions1, error: null })
      .mockResolvedValueOnce({ data: sessions2, error: null });

    const { result, rerender } = renderHook(
      ({ taskId }) => useTaskSessions(supabase, taskId),
      {
        wrapper: createQueryWrapper(),
        initialProps: { taskId: 'task-123' },
      }
    );

    await waitFor(() => {
      expect(result.current.sessions).toEqual(sessions1);
    });

    // Change taskId
    rerender({ taskId: 'task-456' });

    await waitFor(() => {
      expect(result.current.sessions).toEqual(sessions2);
    });

    expect(supabase._chain.eq).toHaveBeenCalledWith('task_id', 'task-456');
  });

  it('handles data being null (no error, but no data)', async () => {
    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: null, error: null });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.sessions).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('orders sessions by started_at ascending', async () => {
    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: [], error: null });

    renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(supabase._chain.order).toHaveBeenCalledWith('started_at', { ascending: true });
    });
  });

  it('handles open sessions (ended_at is null)', async () => {
    const openSession: TaskSession = {
      id: 'session-open',
      task_id: 'task-123',
      user_id: 'user-1',
      started_at: '2024-01-15T12:00:00Z',
      ended_at: null,
    };

    const supabase = mockSupabaseClient() as any;
    supabase._chain.order.mockResolvedValue({ data: [openSession], error: null });

    const { result } = renderHook(() => useTaskSessions(supabase, 'task-123'), {
      wrapper: createQueryWrapper(),
    });

    await waitFor(() => {
      expect(result.current.sessions).toEqual([openSession]);
    });

    expect(result.current.sessions[0].ended_at).toBeNull();
  });
});