/**
 * Unit tests for useSubtasks hook
 * Covers fetchSubtasks, addSubtask, toggleSubtask, deleteSubtask, and return shape
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useSubtasks } from '@shared/hooks/useSubtasks';

const mockAuthContext = {
  session: { user: { id: 'test-user-id' } },
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

const mockSupabaseClient = vi.hoisted(() => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    then: function (onFulfilled: (res: { data: unknown; error: unknown }) => unknown) {
      return Promise.resolve({ data: [], error: null }).then(onFulfilled);
    },
  };
  return {
    from: vi.fn().mockReturnValue(chain),
    _chain: chain,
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
  });

  it('returns subtasks, loading, addSubtask, toggleSubtask, deleteSubtask', () => {
    supabase._chain.then = function (onFulfilled: (res: { data: unknown; error: null }) => unknown) {
      return Promise.resolve({ data: [], error: null }).then(onFulfilled);
    };

    const { result } = renderHook(() => useSubtasks('task-1'));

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
      supabase._chain.then = function (
        onFulfilled: (res: { data: typeof mockSubtasks; error: null }) => unknown
      ) {
        return Promise.resolve({ data: mockSubtasks, error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useSubtasks('task-1'));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.eq).toHaveBeenCalledWith('task_id', 'task-1');
      expect(supabase._chain.order).toHaveBeenCalledWith('position', { ascending: true });
      expect(result.current.subtasks).toEqual(mockSubtasks);
    });

    it('sets loading false and subtasks [] when taskId is null', async () => {
      const { result } = renderHook(() => useSubtasks(null));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.subtasks).toEqual([]);
      expect(supabase.from).not.toHaveBeenCalled();
    });

    it('sets loading false when session has no user', async () => {
      mockAuthContext.session = null as unknown as { user: { id: string } };
      const { result } = renderHook(() => useSubtasks('task-1'));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(supabase.from).not.toHaveBeenCalled();
      mockAuthContext.session = { user: { id: 'test-user-id' } };
    });
  });

  describe('addSubtask', () => {
    it('inserts with user_id, task_id, title, position equal to list length', async () => {
      supabase._chain.then = function (onFulfilled: (res: { data: unknown; error: null }) => unknown) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };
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

      const { result } = renderHook(() => useSubtasks('task-1'));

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
      supabase._chain.then = function (onFulfilled: (res: { data: unknown; error: null }) => unknown) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useSubtasks('task-1'));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.toggleSubtask('st-1', true);
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.update).toHaveBeenCalledWith({ completed: true });
      expect(supabase._chain.eq).toHaveBeenCalledWith('id', 'st-1');
    });
  });

  describe('deleteSubtask', () => {
    it('removes subtask by id', async () => {
      supabase._chain.then = function (onFulfilled: (res: { data: unknown; error: null }) => unknown) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };
      supabase._chain.delete.mockReturnThis();

      const { result } = renderHook(() => useSubtasks('task-1'));

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.deleteSubtask('st-1');
      });

      expect(supabase.from).toHaveBeenCalledWith('subtasks');
      expect(supabase._chain.delete).toHaveBeenCalled();
      expect(supabase._chain.eq).toHaveBeenCalledWith('id', 'st-1');
    });
  });
});
