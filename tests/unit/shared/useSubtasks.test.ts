/**
 * Unit tests for useSubtasks hook
 * Covers fetchSubtasks, addSubtask, toggleSubtask, deleteSubtask, and return shape
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { createQueryWrapper } from '../../helpers/queryWrapper';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useSubtasks } from '@shared/hooks/useSubtasks';

const mockAuthContext = {
  session: { user: { id: 'test-user-id' } },
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

const mockSupabaseClient = vi.hoisted(() => {
  const updateBuilder = {
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  const deleteBuilder = {
    eq: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({ data: [], error: null }),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnValue(updateBuilder),
    delete: vi.fn().mockReturnValue(deleteBuilder),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  };
  return {
    from: vi.fn().mockReturnValue(chain),
    _chain: chain,
    _updateBuilder: updateBuilder,
    _deleteBuilder: deleteBuilder,
  };
});

vi.mock('@/lib/supabase', () => ({
  supabase: mockSupabaseClient,
}));

describe('useSubtasks', () => {
  let supabase: ReturnType<typeof mockSupabaseClient>;

  beforeEach(() => {
    vi.clearAllMocks();
    supabase = mockSupabaseClient;
    mockAuthContext.session = { user: { id: 'test-user-id' } };
    supabase._chain.order.mockResolvedValue({ data: [], error: null });
    supabase._chain.single.mockResolvedValue({ data: null, error: null });
    supabase._updateBuilder.eq.mockResolvedValue({ data: null, error: null });
    supabase._deleteBuilder.eq.mockResolvedValue({ data: null, error: null });
  });

  it('returns subtasks, loading, addSubtask, toggleSubtask, deleteSubtask', () => {
    const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

    expect(result.current).toHaveProperty('subtasks');
    expect(result.current).toHaveProperty('loading');
    expect(result.current).toHaveProperty('addSubtask');
    expect(result.current).toHaveProperty('toggleSubtask');
    expect(result.current).toHaveProperty('deleteSubtask');
    expect(typeof result.current.addSubtask).toBe('function');
    expect(typeof result.current.toggleSubtask).toBe('function');
    expect(typeof result.current.deleteSubtask).toBe('function');
  });

  describe('fetchSubtasks', () => {
    it('queries subtasks filtered by task_id and orders by position', async () => {
      const mockSubtasks = [
        {
          id: 'st-1',
          task_id: 'task-1',
          user_id: 'test-user-id',
          title: 'Subtask 1',
          completed: false,
          position: 0,
          created_at: new Date().toISOString(),
        },
      ];
      supabase._chain.order.mockResolvedValue({ data: mockSubtasks, error: null });

      const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.eq).toHaveBeenCalledWith('task_id', 'task-1');
      expect(supabase._chain.order).toHaveBeenCalledWith('position', { ascending: true });
      expect(result.current.subtasks).toEqual(mockSubtasks);
    });

    it('sets loading false and subtasks [] when taskId is null', async () => {
      const { result } = renderHook(() => useSubtasks(null), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.subtasks).toEqual([]);
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it('sets loading false when session has no user', async () => {
      mockAuthContext.session = null as unknown as { user: { id: string } };
      const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.subtasks).toEqual([]);
      expect(supabase.from).not.toHaveBeenCalled();
      mockAuthContext.session = { user: { id: 'test-user-id' } };
    });
  });

  describe('addSubtask', () => {
    it('inserts with user_id, task_id, title, position equal to list length', async () => {
      const newSubtask = {
        id: 'st-new',
        task_id: 'task-1',
        user_id: 'test-user-id',
        title: 'New subtask',
        completed: false,
        position: 0,
        created_at: new Date().toISOString(),
      };
      supabase._chain.single.mockResolvedValue({ data: newSubtask, error: null });

      const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.addSubtask('New subtask');
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          task_id: 'task-1',
          user_id: 'test-user-id',
          title: 'New subtask',
          position: 0,
        })
      );
    });
  });

  describe('toggleSubtask', () => {
    it('updates completed boolean for given subtask id', async () => {
      const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.toggleSubtask('st-1', true);
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.update).toHaveBeenCalledWith({ completed: true });
      expect(supabase._updateBuilder.eq).toHaveBeenCalledWith('id', 'st-1');
    });
  });

  describe('deleteSubtask', () => {
    it('removes subtask by id', async () => {
      const { result } = renderHook(() => useSubtasks('task-1'), {
      wrapper: createQueryWrapper(),
    });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.deleteSubtask('st-1');
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.delete).toHaveBeenCalled();
      expect(supabase._deleteBuilder.eq).toHaveBeenCalledWith('id', 'st-1');
    });
  });
});
