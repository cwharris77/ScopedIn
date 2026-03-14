/**
 * Tests for useViewTask hook (web)
 * The hook uses a single supabase.rpc('get_task_view') call that returns all
 * task view data in one round trip.
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useViewTask } from '@/hooks/useViewTask';
import { TASK_STATUS } from '@shared/constants/tasks';
import { mockTask, mockTag, mockProject } from '../../../helpers/fixtures';

// Mock useTasks hook
const mockUseTasks = {
  tasks: [],
  startTask: vi.fn(),
  pauseTask: vi.fn(),
  completeTask: vi.fn(),
  markTaskInProgress: vi.fn(),
  ensureTaskLoaded: vi.fn(),
};

vi.mock('@shared/hooks/useTasks', () => ({
  useTasks: () => mockUseTasks,
}));

const mockSupabase = vi.hoisted(() => ({
  rpc: vi.fn(),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => mockSupabase,
}));

/** Build a successful RPC response wrapping the given row fields. */
function rpcOk(row: {
  task: ReturnType<typeof mockTask>;
  tags?: ReturnType<typeof mockTag>[];
  sessions?: unknown[];
  project?: ReturnType<typeof mockProject> | null;
  siblings?: { id: string; name: string; status: string }[];
}) {
  return {
    data: {
      task: row.task,
      tags: row.tags ?? [],
      sessions: row.sessions ?? [],
      project: row.project ?? null,
      siblings: row.siblings ?? [],
    },
    error: null,
  };
}

describe('useViewTask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTasks.tasks = [];
    mockUseTasks.startTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.pauseTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.completeTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.markTaskInProgress.mockResolvedValue({ data: null, error: null });
    // Default: no task found
    mockSupabase.rpc.mockResolvedValue({ data: null, error: null });
  });

  describe('initial state', () => {
    it('initializes with null task when id is undefined', async () => {
      const { result } = renderHook(() => useViewTask(undefined), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toBeNull();
      expect(result.current.tags).toEqual([]);
      expect(result.current.project).toBeNull();
      expect(result.current.siblingTasks).toEqual([]);
      expect(result.current.sessions).toEqual([]);
    });

    it('starts loading when id is provided and no context task', () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      expect(result.current.loading).toBe(true);
    });
  });

  describe('fetchDetail', () => {
    it('fetches task, tags, and sessions via single RPC call', async () => {
      const task = mockTask({ id: 'task-123', user_id: 'user-1', name: 'Test Task' });
      const tags = [mockTag({ id: 'tag-1', name: 'Tag 1' })];
      const sessions = [
        {
          id: 'session-1',
          task_id: 'task-123',
          user_id: 'user-1',
          started_at: '2024-01-15T10:00:00Z',
          ended_at: '2024-01-15T11:00:00Z',
        },
      ];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task, tags, sessions }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toEqual(task);
      expect(result.current.tags).toEqual(tags);
      expect(result.current.sessions).toEqual(sessions);
    });

    it('fetches project and sibling tasks when task has project_id', async () => {
      const task = mockTask({ id: 'task-123', user_id: 'user-1', project_id: 'project-1' });
      const project = mockProject({ id: 'project-1', name: 'Project 1' });
      const siblings = [
        { id: 'sibling-1', name: 'Sibling 1', status: 'pending' },
        { id: 'sibling-2', name: 'Sibling 2', status: 'completed' },
      ];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task, project, siblings }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.project).toEqual(project);
      expect(result.current.siblingTasks).toEqual(siblings);
    });

    it('calls RPC with the correct task id', async () => {
      const task = mockTask({ id: 'task-abc' });
      mockSupabase.rpc.mockResolvedValue(rpcOk({ task }));

      renderHook(() => useViewTask('task-abc'), { wrapper: createQueryWrapper() });

      await waitFor(() => {
        expect(mockSupabase.rpc).toHaveBeenCalledWith('get_task_view', { p_task_id: 'task-abc' });
      });
    });

    it('throws RPC errors so React Query can surface retries and error state', async () => {
      const mockError = { message: 'DB error', code: '500' };

      mockSupabase.rpc.mockResolvedValue({ data: null, error: mockError });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { result } = renderHook(() => useViewTask('nonexistent'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // React Query catches the throw and exposes it; task stays null
      expect(result.current.task).toBeNull();

      consoleSpy.mockRestore();
    });

    it('handles null RPC data (task not found)', async () => {
      mockSupabase.rpc.mockResolvedValue({ data: null, error: null });

      const { result } = renderHook(() => useViewTask('nonexistent'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toBeNull();
      expect(result.current.tags).toEqual([]);
      expect(result.current.project).toBeNull();
      expect(result.current.siblingTasks).toEqual([]);
      expect(result.current.sessions).toEqual([]);
    });
  });

  describe('task from context', () => {
    it('uses task from useTasks context if available', async () => {
      const contextTask = mockTask({ id: 'task-123', name: 'Context Task' });
      mockUseTasks.tasks = [contextTask];

      mockSupabase.rpc.mockResolvedValue({ data: null, error: null });

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toEqual(contextTask);
    });

    it('prefers context task over fetched task', async () => {
      const contextTask = mockTask({ id: 'task-123', name: 'Context Task' });
      const fetchedTask = mockTask({ id: 'task-123', name: 'Fetched Task' });
      mockUseTasks.tasks = [contextTask];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task: fetchedTask }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toEqual(contextTask);
    });
  });

  describe('elapsed time calculation', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('calculates elapsed for paused task', async () => {
      const task = mockTask({
        id: 'task-123',
        status: TASK_STATUS.PAUSED,
        actual_seconds: 1800,
      });
      mockUseTasks.tasks = [task];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.elapsed).toBe(1800);
    });

    it('calculates elapsed for running task with live delta', async () => {
      const startedAt = new Date('2024-01-15T11:50:00Z').toISOString(); // 10 min ago
      const task = mockTask({
        id: 'task-123',
        status: TASK_STATUS.RUNNING,
        started_at: startedAt,
        actual_seconds: 300,
      });
      mockUseTasks.tasks = [task];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // 300 base + 600 live = 900 seconds
      expect(result.current.elapsed).toBe(900);
    });
  });

  describe('action handlers', () => {
    it('handleStart calls startTask', async () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.handleStart();
      });

      expect(mockUseTasks.startTask).toHaveBeenCalledWith('task-123');
    });

    it('handlePause calls pauseTask', async () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.handlePause();
      });

      expect(mockUseTasks.pauseTask).toHaveBeenCalledWith('task-123');
    });

    it('handleComplete calls completeTask with notes', async () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.handleComplete({ completion_notes: 'Done!' });
      });

      expect(mockUseTasks.completeTask).toHaveBeenCalledWith('task-123', {
        completion_notes: 'Done!',
      });
    });

    it('handleReopen calls markTaskInProgress', async () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.handleReopen();
      });

      expect(mockUseTasks.markTaskInProgress).toHaveBeenCalledWith('task-123');
    });

    it('action handlers do nothing when id is undefined', async () => {
      const { result } = renderHook(() => useViewTask(undefined), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      await act(async () => {
        await result.current.handleStart();
        await result.current.handlePause();
        await result.current.handleComplete();
        await result.current.handleReopen();
      });

      expect(mockUseTasks.startTask).not.toHaveBeenCalled();
      expect(mockUseTasks.pauseTask).not.toHaveBeenCalled();
      expect(mockUseTasks.completeTask).not.toHaveBeenCalled();
      expect(mockUseTasks.markTaskInProgress).not.toHaveBeenCalled();
    });
  });

  describe('ensureTaskLoaded', () => {
    it('calls ensureTaskLoaded when fetchedTask is set', async () => {
      const task = mockTask({ id: 'task-123', name: 'Fetched Task' });
      mockSupabase.rpc.mockResolvedValue(rpcOk({ task }));

      renderHook(() => useViewTask('task-123'), { wrapper: createQueryWrapper() });

      await waitFor(() => {
        expect(mockUseTasks.ensureTaskLoaded).toHaveBeenCalledWith('task-123', task);
      });
    });
  });

  describe('refetching', () => {
    it('provides fetchTask function to manually refetch', async () => {
      const initialTask = mockTask({ id: 'task-123', name: 'Initial' });
      const updatedTask = mockTask({ id: 'task-123', name: 'Updated' });

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task: initialTask }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.task).toMatchObject({ name: 'Initial' });
      });

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task: updatedTask }));

      await act(async () => {
        await result.current.fetchTask();
      });

      await waitFor(() => {
        expect(result.current.task).toMatchObject({ name: 'Updated' });
      });
    });
  });

  describe('edge cases', () => {
    it('returns empty siblings when task has no project', async () => {
      const task = mockTask({ id: 'task-123', user_id: 'user-1', project_id: null });
      mockSupabase.rpc.mockResolvedValue(rpcOk({ task, project: null, siblings: [] }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.project).toBeNull();
      expect(result.current.siblingTasks).toEqual([]);
    });

    it('handles empty string id as valid (query disabled)', async () => {
      const { result } = renderHook(() => useViewTask(''), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toBeNull();
    });

    it('handles sessions with null ended_at (open session)', async () => {
      const task = mockTask({ id: 'task-123', user_id: 'user-1' });
      const sessions = [
        {
          id: 'session-open',
          task_id: 'task-123',
          user_id: 'user-1',
          started_at: '2024-01-15T10:00:00Z',
          ended_at: null,
        },
      ];

      mockSupabase.rpc.mockResolvedValue(rpcOk({ task, sessions }));

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.sessions).toEqual(sessions);
      expect(result.current.sessions[0].ended_at).toBeNull();
    });
  });
});
