/**
 * Comprehensive tests for useTasks hook
 * Tests all CRUD operations, task actions (start/pause/complete), and state management
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useTasks } from '@shared/hooks/useTasks';
import { TASK_STATUS } from '@shared/constants/tasks';
import { mockTask } from '../../../helpers/fixtures';
import React from 'react';

// Mock AuthContext
const mockAuthContext = {
  session: {
    user: { id: 'test-user-id' },
  },
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthContext,
}));

// Mock supabase client — hoisted so vi.mock can reference it
const mockSupabaseClient = vi.hoisted(() => () => {
  const mockChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    then: function (onFulfilled: any) {
      return Promise.resolve({ data: null, error: null }).then(onFulfilled);
    },
  };

  const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });

  return {
    from: vi.fn().mockReturnValue(mockChain),
    rpc: mockRpc,
    _chain: mockChain,
    _rpc: mockRpc,
  };
});

const mockSupabase = vi.hoisted(() => mockSupabaseClient());

vi.mock('@/lib/supabase', () => ({
  supabase: mockSupabase,
}));

describe('useTasks', () => {
  let supabase: ReturnType<ReturnType<typeof mockSupabaseClient>>;

  beforeEach(() => {
    vi.clearAllMocks();
    supabase = mockSupabase;
  });

  describe('fetchTasks', () => {
    it('fetches tasks on mount when user is logged in', async () => {
      const mockTasks = [
        mockTask({ id: 'task-1', name: 'Task 1' }),
        mockTask({ id: 'task-2', name: 'Task 2' }),
      ];

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: mockTasks, error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      expect(result.current.loading).toBe(true);

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.tasks).toEqual(mockTasks);
      expect(result.current.error).toBeNull();
    });

    it('filters out old completed tasks (90 days)', async () => {
      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(supabase.from).toHaveBeenCalledWith('tasks');
      expect(supabase._chain.eq).toHaveBeenCalledWith('user_id', 'test-user-id');
      expect(supabase._chain.or).toHaveBeenCalled();
      expect(supabase._chain.order).toHaveBeenCalledWith('created_at', {
        ascending: false,
      });
    });

    it('sets error when fetch fails', async () => {
      const mockError = {
        message: 'Database error',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: null, error: mockError }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.error).toEqual(mockError);
      expect(result.current.tasks).toEqual([]);
    });

    it('does not fetch when no session', async () => {
      mockAuthContext.session = null as any;

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(supabase.from).not.toHaveBeenCalled();

      // Restore session
      mockAuthContext.session = { user: { id: 'test-user-id' } } as any;
    });
  });

  describe('loadOlderCompleted', () => {
    it('fetches all completed tasks and merges them without duplicates', async () => {
      const initialTasks = [
        mockTask({ id: 'task-1', name: 'Recent', status: TASK_STATUS.PENDING }),
      ];
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: initialTasks, error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.olderCompletedLoaded).toBe(false);

      const olderCompleted = [
        mockTask({ id: 'task-1', name: 'Recent', status: TASK_STATUS.PENDING }),
        mockTask({
          id: 'task-2',
          name: 'Old completed',
          status: TASK_STATUS.COMPLETED,
        }),
      ];
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: olderCompleted, error: null }).then(onFulfilled);
      };

      await act(async () => {
        await result.current.loadOlderCompleted();
      });

      expect(supabase._chain.eq).toHaveBeenCalledWith('status', TASK_STATUS.COMPLETED);
      expect(result.current.olderCompletedLoaded).toBe(true);
      expect(result.current.tasks.map((t) => t.id)).toEqual(['task-1', 'task-2']);
    });

    it('returns an error and leaves olderCompletedLoaded false when the fetch fails', async () => {
      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const mockError = {
        message: 'Database error',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: null, error: mockError }).then(onFulfilled);
      };

      let response: { error: unknown } | undefined;
      await act(async () => {
        response = await result.current.loadOlderCompleted();
      });

      expect(response?.error).toEqual(mockError);
      expect(result.current.olderCompletedLoaded).toBe(false);
    });
  });

  describe('addTask', () => {
    it('adds a new task and updates local state', async () => {
      const newTask = mockTask({ id: 'new-task', name: 'New Task' });
      supabase._chain.single.mockResolvedValue({ data: newTask, error: null });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      let response: any;
      await act(async () => {
        response = await result.current.addTask({
          name: 'New Task',
          estimated_minutes: 30,
        });
      });

      expect(response.data).toEqual(newTask);
      expect(response.error).toBeNull();
      await waitFor(() => {
        expect(result.current.tasks).toContainEqual(newTask);
      });
    });

    it('returns error when no session', async () => {
      mockAuthContext.session = null as any;

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.addTask({
        name: 'New Task',
        estimated_minutes: 30,
      });

      expect(response.error).toBe('No user');
      expect(response.data).toBeNull();

      // Restore session
      mockAuthContext.session = { user: { id: 'test-user-id' } } as any;
    });

    it('handles insert error', async () => {
      const mockError = {
        message: 'Insert failed',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.single.mockResolvedValue({
        data: null,
        error: mockError,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.addTask({
        name: 'New Task',
        estimated_minutes: 30,
      });

      expect(response.error).toEqual(mockError);
      expect(response.data).toBeNull();
    });
  });

  describe('updateTask', () => {
    it('updates task and refreshes local state', async () => {
      const existingTask = mockTask({ id: 'task-1', name: 'Old Name' });
      const updatedTask = { ...existingTask, name: 'New Name' };

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [existingTask], error: null }).then(onFulfilled);
      };
      supabase._chain.single.mockResolvedValue({
        data: updatedTask,
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks).toContainEqual(existingTask);
      });

      await act(async () => {
        await result.current.updateTask('task-1', { name: 'New Name' });
      });

      await waitFor(() => {
        expect(result.current.tasks.find((t) => t.id === 'task-1')?.name).toBe('New Name');
      });
    });

    it('handles update error', async () => {
      const mockError = {
        message: 'Update failed',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.single.mockResolvedValue({
        data: null,
        error: mockError,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.updateTask('task-1', {
        name: 'New Name',
      });

      expect(response.error).toEqual(mockError);
    });
  });

  describe('deleteTask', () => {
    it('deletes task and removes from local state', async () => {
      const task1 = mockTask({ id: 'task-1' });
      const task2 = mockTask({ id: 'task-2' });

      let callCount = 0;
      supabase._chain.then = function (onFulfilled: any) {
        callCount++;
        const payload =
          callCount === 1 ? { data: [task1, task2], error: null } : { data: null, error: null };
        return Promise.resolve(payload).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(2);
      });

      await act(async () => {
        await result.current.deleteTask('task-1');
      });

      await waitFor(() => {
        expect(result.current.tasks.find((t) => t.id === 'task-1')).toBeUndefined();
      });
      expect(result.current.tasks.find((t) => t.id === 'task-2')).toBeDefined();
    });

    it('handles delete error', async () => {
      const mockError = {
        message: 'Delete failed',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: null, error: mockError }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.deleteTask('task-1');

      expect(response.error).toEqual(mockError);
    });
  });

  describe('startTask', () => {
    it('starts a task and pauses any running task', async () => {
      const runningTask = mockTask({
        id: 'running-task',
        status: TASK_STATUS.RUNNING,
        started_at: new Date().toISOString(),
      });
      const pendingTask = mockTask({
        id: 'pending-task',
        status: TASK_STATUS.PENDING,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({
          data: [runningTask, pendingTask],
          error: null,
        }).then(onFulfilled);
      };

      const startedPendingTask = {
        ...pendingTask,
        status: TASK_STATUS.RUNNING,
        started_at: new Date().toISOString(),
      };
      const pausedRunningTask = {
        ...runningTask,
        status: TASK_STATUS.PAUSED,
        started_at: null,
      };

      supabase._rpc.mockResolvedValue({
        data: [pausedRunningTask, startedPendingTask],
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(2);
      });

      await act(async () => {
        await result.current.startTask('pending-task');
      });

      expect(supabase._rpc).toHaveBeenCalledWith('start_task', {
        p_task_id: 'pending-task',
      });
    });

    it('returns error when no user session', async () => {
      mockAuthContext.session = null as any;

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      const response = await result.current.startTask('task-1');

      expect(response.error).toBe('No user');
      expect(response.data).toBeNull();

      // Restore session
      mockAuthContext.session = { user: { id: 'test-user-id' } } as any;
    });

    it('handles RPC error and refetches tasks', async () => {
      const mockError = {
        message: 'RPC failed',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._rpc.mockResolvedValue({ data: null, error: mockError });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.startTask('task-1');

      expect(response.error).toEqual(mockError);
      expect(response.data).toBeNull();
    });
  });

  describe('pauseTask', () => {
    it('pauses a running task', async () => {
      const runningTask = mockTask({
        id: 'running-task',
        status: TASK_STATUS.RUNNING,
        started_at: new Date().toISOString(),
        actual_seconds: 0,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [runningTask], error: null }).then(onFulfilled);
      };

      const pausedTask = {
        ...runningTask,
        status: TASK_STATUS.PAUSED,
        started_at: null,
        actual_seconds: 60,
      };

      supabase._rpc.mockResolvedValue({ data: pausedTask, error: null });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.pauseTask('running-task');
      });

      expect(supabase._rpc).toHaveBeenCalledWith('pause_task', {
        p_task_id: 'running-task',
      });
    });

    it('returns error when task is not running', async () => {
      const pausedTask = mockTask({
        id: 'paused-task',
        status: TASK_STATUS.PAUSED,
        started_at: null,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [pausedTask], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      const response = await result.current.pauseTask('paused-task');

      expect(response.error).toBe('Task not running');
    });
  });

  describe('completeTask', () => {
    it('completes a running task with notes', async () => {
      const runningTask = mockTask({
        id: 'running-task',
        status: TASK_STATUS.RUNNING,
        started_at: new Date().toISOString(),
        actual_seconds: 0,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [runningTask], error: null }).then(onFulfilled);
      };

      const completedTask = {
        ...runningTask,
        status: TASK_STATUS.COMPLETED,
        started_at: null,
        completed_at: new Date().toISOString(),
        actual_seconds: 60,
        completion_notes: 'Test notes',
      };

      supabase._rpc.mockResolvedValue({ data: completedTask, error: null });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.completeTask('running-task', {
          completion_notes: 'Test notes',
        });
      });

      expect(supabase._rpc).toHaveBeenCalledWith('complete_task', {
        p_task_id: 'running-task',
        p_completion_notes: 'Test notes',
      });
    });

    it('completes a paused task without notes', async () => {
      const pausedTask = mockTask({
        id: 'paused-task',
        status: TASK_STATUS.PAUSED,
        actual_seconds: 1200,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [pausedTask], error: null }).then(onFulfilled);
      };

      const completedTask = {
        ...pausedTask,
        status: TASK_STATUS.COMPLETED,
        completed_at: new Date().toISOString(),
        completion_notes: null,
      };

      supabase._rpc.mockResolvedValue({ data: completedTask, error: null });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.completeTask('paused-task');
      });

      expect(supabase._rpc).toHaveBeenCalledWith('complete_task', {
        p_task_id: 'paused-task',
        p_completion_notes: undefined,
      });
    });

    it('trims empty notes to null', async () => {
      const task = mockTask({ id: 'task-1', status: TASK_STATUS.PAUSED });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [task], error: null }).then(onFulfilled);
      };

      supabase._rpc.mockResolvedValue({
        data: { ...task, status: TASK_STATUS.COMPLETED },
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.completeTask('task-1', {
          completion_notes: '   ',
        });
      });

      expect(supabase._rpc).toHaveBeenCalledWith('complete_task', {
        p_task_id: 'task-1',
        p_completion_notes: undefined,
      });
    });
  });

  describe('markTaskInProgress', () => {
    it('reopens a completed task', async () => {
      const completedTask = mockTask({
        id: 'completed-task',
        status: TASK_STATUS.COMPLETED,
        completed_at: new Date().toISOString(),
        completion_notes: 'Done',
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [completedTask], error: null }).then(onFulfilled);
      };

      const reopenedTask = {
        ...completedTask,
        status: TASK_STATUS.PAUSED,
        completed_at: null,
        completion_notes: null,
      };

      supabase._chain.single.mockResolvedValue({
        data: reopenedTask,
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.markTaskInProgress('completed-task');
      });

      await waitFor(() => {
        expect(result.current.tasks[0].status).toBe(TASK_STATUS.PAUSED);
      });
      expect(result.current.tasks[0].completed_at).toBeNull();
      expect(result.current.tasks[0].completion_notes).toBeNull();
    });

    it('returns error when task not found', async () => {
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.markTaskInProgress('nonexistent');

      expect(response.error).toBe('Task not found');
    });

    it('returns error when task is not completed', async () => {
      const pausedTask = mockTask({
        id: 'paused-task',
        status: TASK_STATUS.PAUSED,
      });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [pausedTask], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      const response = await result.current.markTaskInProgress('paused-task');

      expect(response.error).toBe('Task not completed');
    });
  });

  describe('getTask', () => {
    it('fetches a single task by id', async () => {
      const task = mockTask({ id: 'task-1', name: 'Single Task' });
      supabase._chain.maybeSingle.mockResolvedValue({
        data: task,
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.getTask('task-1');

      expect(response.data).toEqual(task);
      expect(supabase._chain.eq).toHaveBeenCalledWith('id', 'task-1');
    });

    it('returns error when fetch fails', async () => {
      const mockError = {
        message: 'Fetch failed',
        code: '500',
        details: '',
        hint: '',
      };
      supabase._chain.maybeSingle.mockResolvedValue({
        data: null,
        error: mockError,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const response = await result.current.getTask('task-1');

      expect(response.error).toEqual(mockError);
    });
  });

  describe('ensureTaskLoaded', () => {
    it('does nothing if task already in list', async () => {
      const task = mockTask({ id: 'task-1' });

      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [task], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      const initialLength = result.current.tasks.length;

      await act(async () => {
        await result.current.ensureTaskLoaded('task-1');
      });

      expect(result.current.tasks.length).toBe(initialLength);
    });

    it('adds provided task if not in list', async () => {
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      const newTask = mockTask({ id: 'new-task' });

      await act(async () => {
        await result.current.ensureTaskLoaded('new-task', newTask);
      });

      await waitFor(() => {
        expect(result.current.tasks).toContainEqual(newTask);
      });
    });

    it('fetches task if not in list and not provided', async () => {
      supabase._chain.then = function (onFulfilled: any) {
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      };

      const fetchedTask = mockTask({ id: 'fetched-task' });
      supabase._chain.maybeSingle.mockResolvedValue({
        data: fetchedTask,
        error: null,
      });

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.ensureTaskLoaded('fetched-task');
      });

      await waitFor(() => {
        expect(result.current.tasks).toContainEqual(fetchedTask);
      });
    });
  });

  describe('refetch', () => {
    it('refetches tasks when called', async () => {
      const initialTasks = [mockTask({ id: 'task-1' })];
      const updatedTasks = [mockTask({ id: 'task-1' }), mockTask({ id: 'task-2' })];

      let fetchCallCount = 0;
      supabase._chain.then = function (onFulfilled: any) {
        fetchCallCount++;
        const data = fetchCallCount === 1 ? initialTasks : updatedTasks;
        return Promise.resolve({ data, error: null }).then(onFulfilled);
      };

      const { result } = renderHook(() => useTasks(), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(1);
      });

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => {
        expect(result.current.tasks.length).toBe(2);
      });
    });
  });
});
