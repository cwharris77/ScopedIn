/**
 * Comprehensive tests for useViewTask hook (web)
 * Tests task fetching, sessions, actions, and state management
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useViewTask } from '@/hooks/useViewTask';
import { TASK_STATUS } from '@shared/constants/tasks';
import { mockTask, mockTag, mockProject } from '../../../helpers/fixtures';
import { mockPostgrestChain } from '../../../helpers/mocks';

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

// Per-query results: tests set these; from() returns chains that resolve to them.
// For "tasks": 1st in each fetch = main task; 2nd (after projects) = siblings.
let prevTable = '';
const mockQueryResults: Record<string, { data: unknown; error: unknown }> = {
  tasks: { data: null, error: null },
  tags: { data: [], error: null },
  task_tags: { data: [], error: null },
  task_sessions: { data: [], error: null },
  projects: { data: null, error: null },
  tasks_siblings: { data: [], error: null },
};

const mockSupabase = vi.hoisted(() => ({
  from: vi.fn().mockImplementation((table: string) => {
    const key =
      table === 'tasks'
        ? (prevTable === 'projects' ? 'tasks_siblings' : 'tasks')
        : table;
    prevTable = table;
    return mockPostgrestChain(mockQueryResults[key] ?? { data: [], error: null });
  }),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => mockSupabase,
}));

describe('useViewTask', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prevTable = '';
    mockQueryResults.tasks = { data: null, error: null };
    mockQueryResults.tags = { data: [], error: null };
    mockQueryResults.task_tags = { data: [], error: null };
    mockQueryResults.task_sessions = { data: [], error: null };
    mockQueryResults.projects = { data: null, error: null };
    mockQueryResults.tasks_siblings = { data: [], error: null };
    mockUseTasks.tasks = [];
    mockUseTasks.startTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.pauseTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.completeTask.mockResolvedValue({ data: null, error: null });
    mockUseTasks.markTaskInProgress.mockResolvedValue({ data: null, error: null });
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

    it('starts loading when id is provided', () => {
      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      expect(result.current.loading).toBe(true);
    });
  });

  describe('fetchDetail', () => {
    it('fetches task, tags, and sessions', async () => {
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

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: tags, error: null };
      mockQueryResults.task_tags = { data: [{ tag_id: 'tag-1' }], error: null };
      mockQueryResults.task_sessions = { data: sessions, error: null };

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
      const task = mockTask({
        id: 'task-123',
        user_id: 'user-1',
        project_id: 'project-1',
      });
      const project = mockProject({ id: 'project-1', name: 'Project 1' });
      const siblingTasks = [
        { id: 'sibling-1', name: 'Sibling 1', status: 'pending' },
        { id: 'sibling-2', name: 'Sibling 2', status: 'completed' },
      ];

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };
      mockQueryResults.projects = { data: project, error: null };
      mockQueryResults.tasks_siblings = { data: siblingTasks, error: null };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.project).toEqual(project);
      expect(result.current.siblingTasks).toEqual(siblingTasks);
    });

    it('handles task not found', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const mockError = { message: 'Not found', code: '404' };
      mockQueryResults.tasks = { data: null, error: mockError };

      const { result } = renderHook(() => useViewTask('nonexistent'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toBeNull();
      expect(consoleSpy).toHaveBeenCalledWith('Error fetching task:', mockError);

      consoleSpy.mockRestore();
    });

    it('handles tags fetch error', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const task = mockTask({ id: 'task-123', user_id: 'user-1' });
      const mockError = { message: 'Tags error', code: '500' };

      mockQueryResults.tasks = { data: task, error: null };
      // task_tags must return a non-empty list so the secondary tags fetch is triggered
      mockQueryResults.task_tags = { data: [{ tag_id: 'tag-1' }], error: null };
      mockQueryResults.tags = { data: null, error: mockError };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toBeNull();
      expect(result.current.tags).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith('Error fetching tags:', mockError);

      consoleSpy.mockRestore();
    });

    it('handles project fetch error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const task = mockTask({ id: 'task-123', user_id: 'user-1', project_id: 'project-1' });
      const mockError = { message: 'Project error', code: '500' };

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };
      mockQueryResults.projects = { data: null, error: mockError };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.project).toBeNull();
      expect(result.current.siblingTasks).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith('Error fetching project:', mockError);

      consoleSpy.mockRestore();
    });
  });

  describe('task from context', () => {
    it('uses task from useTasks context if available', async () => {
      const contextTask = mockTask({ id: 'task-123', name: 'Context Task' });
      mockUseTasks.tasks = [contextTask];

      mockQueryResults.tasks = { data: null, error: null };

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

      mockQueryResults.tasks = { data: fetchedTask, error: null };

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

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };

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

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };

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

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // Should be called after fetchedTask is set
      await waitFor(() => {
        expect(mockUseTasks.ensureTaskLoaded).toHaveBeenCalledWith('task-123', task);
      });
    });
  });

  describe('refetching', () => {
    it('provides fetchTask function to manually refetch', async () => {
      const initialTask = mockTask({ id: 'task-123', name: 'Initial' });
      const updatedTask = mockTask({ id: 'task-123', name: 'Updated' });

      mockQueryResults.tasks = { data: initialTask, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.task).toMatchObject({ name: 'Initial' });

      mockQueryResults.tasks = { data: updatedTask, error: null };

      await act(async () => {
        await result.current.fetchTask();
      });

      await waitFor(() => {
        expect(result.current.task).toMatchObject({ name: 'Updated' });
      });
    });
  });

  describe('edge cases', () => {
    it('handles empty string id as valid', async () => {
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

      mockQueryResults.tasks = { data: task, error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: sessions, error: null };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      expect(result.current.sessions).toEqual(sessions);
      expect(result.current.sessions[0].ended_at).toBeNull();
    });

    it('limits sibling tasks to 8', async () => {
      const task = mockTask({ id: 'task-123', project_id: 'project-1' });
      const project = mockProject({ id: 'project-1' });

      mockQueryResults.tasks = { data: task, error: null };
      // Include a tag so the secondary tags fetch runs, making call order deterministic:
      // tasks(0), task_tags(1), task_sessions(2), projects(3), tasks-siblings(4), tags(5)
      mockQueryResults.task_tags = { data: [{ tag_id: 'tag-1' }], error: null };
      mockQueryResults.tags = { data: [], error: null };
      mockQueryResults.task_sessions = { data: [], error: null };
      mockQueryResults.projects = { data: project, error: null };
      mockQueryResults.tasks_siblings = { data: [], error: null };

      const { result } = renderHook(() => useViewTask('task-123'), {
        wrapper: createQueryWrapper(),
      });

      await waitFor(() => {
        expect(result.current.loading).toBe(false);
      });

      // Siblings query is 5th from() call (tasks, task_tags, task_sessions, projects, tasks-siblings, tags)
      // project/siblings now fetched in parallel with task_tags/sessions; tags is last (sequential)
      const siblingsChain = mockSupabase.from.mock.results[4]?.value;
      expect(siblingsChain?.limit).toHaveBeenCalledWith(8);
    });
  });
});