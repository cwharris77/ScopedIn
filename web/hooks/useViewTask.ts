'use client';

import { createClient } from '@/lib/supabase/client';
import { TASK_STATUS } from '@shared/constants';
import { useNow } from '@shared/hooks/useNow';
import { useTasks } from '@shared/hooks/useTasks';
import { type TaskSession } from '@shared/hooks/useTaskSessions';
import { getElapsedSecondsWithNow } from '@shared/utils/time';
import { Project, Tag, Task } from '@shared/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo } from 'react';

const TASK_VIEW_QUERY_KEY = ['taskView'] as const;

interface TaskViewData {
  task: Task | null;
  tags: Tag[];
  project: Project | null;
  siblingTasks: Pick<Task, 'id' | 'name' | 'status'>[];
  sessions: TaskSession[];
}

interface TaskViewRpcRow {
  task: Task;
  tags: Tag[];
  sessions: TaskSession[];
  project: Project | null;
  siblings: Pick<Task, 'id' | 'name' | 'status'>[];
}

async function fetchTaskView(
  supabase: ReturnType<typeof createClient>,
  id: string
): Promise<TaskViewData> {
  const { data, error } = await supabase.rpc('get_task_view', { p_task_id: id });

  if (error) {
    throw error;
  }

  if (!data) {
    return { task: null, tags: [], project: null, siblingTasks: [], sessions: [] };
  }

  const row = data as unknown as TaskViewRpcRow;
  return {
    task: row.task,
    tags: row.tags ?? [],
    project: row.project ?? null,
    siblingTasks: row.siblings ?? [],
    sessions: row.sessions ?? [],
  };
}

/**
 * Provides view-model state and actions for inspecting and controlling a single task.
 *
 * Uses TanStack Query for task detail, tags, project, siblings, and sessions with caching.
 *
 * @param id - The task ID to view; when `undefined` the hook clears loaded task-related state.
 */
export function useViewTask(id: string | undefined) {
  const supabase = useMemo(() => createClient(), []);
  const { tasks, startTask, pauseTask, completeTask, markTaskInProgress, ensureTaskLoaded } =
    useTasks();

  const taskFromContext = id ? tasks.find((t) => t.id === id) : null;

  const { data, isPending, refetch } = useQuery({
    queryKey: [...TASK_VIEW_QUERY_KEY, id],
    queryFn: () => fetchTaskView(supabase, id!),
    enabled: !!id,
    staleTime: 1000 * 60, // 1 minute
  });

  const task = taskFromContext ?? data?.task ?? null;
  const tags = data?.tags ?? [];
  const project = data?.project ?? null;
  const siblingTasks = data?.siblingTasks ?? [];
  const sessions = data?.sessions ?? [];

  /* eslint-disable-next-line no-restricted-syntax -- sync task to context when data loads; Phase 2: React Query */
  useEffect(() => {
    if (id && data?.task) {
      ensureTaskLoaded(id, data.task);
    }
  }, [id, data?.task, ensureTaskLoaded]);

  const isRunning = task?.status === TASK_STATUS.RUNNING;
  const now = useNow(isRunning);

  const handleStart = useCallback(async () => {
    if (!id) return;
    await startTask(id);
  }, [id, startTask]);

  const handlePause = useCallback(async () => {
    if (!id) return;
    await pauseTask(id);
  }, [id, pauseTask]);

  const handleComplete = useCallback(
    async (options?: { completion_notes?: string }) => {
      if (!id) return { data: null, error: 'No id' };
      return completeTask(id, options);
    },
    [id, completeTask]
  );

  const handleReopen = useCallback(async () => {
    if (!id) return;
    await markTaskInProgress(id);
  }, [id, markTaskInProgress]);

  const elapsed = task ? getElapsedSecondsWithNow(task, now) : 0;

  return {
    task,
    tags,
    project,
    siblingTasks,
    sessions,
    // Only block on loading if we have no task at all — supplementary data (tags, sessions,
    // project) loads in the background and renders when ready. When navigating from the task
    // list, taskFromContext is available immediately so loading is never true.
    loading: !!id && !task && isPending,
    now,
    elapsed,
    fetchTask: refetch,
    handleStart,
    handlePause,
    handleComplete,
    handleReopen,
  };
}
