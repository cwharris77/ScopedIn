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

async function fetchTaskView(
  supabase: ReturnType<typeof createClient>,
  id: string
): Promise<TaskViewData> {
  const { data: taskData, error: taskError } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', id)
    .single();

  if (taskError || !taskData) {
    if (taskError) console.error('Error fetching task:', taskError);
    return {
      task: null,
      tags: [],
      project: null,
      siblingTasks: [],
      sessions: [],
    };
  }

  // Fetch task_tags, sessions, and project data all in parallel.
  // project_id is already known from taskData so we don't need to wait for task_tags.
  const [taskTagsRes, sessionsRes, projRes, siblingsRes] = await Promise.all([
    supabase.from('task_tags').select('tag_id').eq('task_id', id),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (supabase as any)
      .from('task_sessions')
      .select('*')
      .eq('task_id', id)
      .order('started_at', { ascending: true }),
    taskData.project_id
      ? supabase.from('projects').select('*').eq('id', taskData.project_id).single()
      : Promise.resolve({ data: null, error: null }),
    taskData.project_id
      ? supabase
          .from('tasks')
          .select('id, name, status')
          .eq('project_id', taskData.project_id)
          .neq('id', id)
          .limit(8)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (taskTagsRes.error) {
    console.error('Error fetching tags:', taskTagsRes.error);
    return {
      task: null,
      tags: [],
      project: null,
      siblingTasks: [],
      sessions: [],
    };
  }

  const tagIds = taskTagsRes.data?.map((tt) => tt.tag_id) ?? [];
  let tags: Tag[] = [];
  if (tagIds.length > 0) {
    const { data: tagsData, error: tagsError } = await supabase
      .from('tags')
      .select('*')
      .in('id', tagIds);
    if (tagsError) {
      console.error('Error fetching tags:', tagsError);
      return { task: null, tags: [], project: null, siblingTasks: [], sessions: [] };
    }
    tags = (tagsData ?? []) as Tag[];
  }
  const sessions = (sessionsRes.data ?? []) as TaskSession[];

  let project: Project | null = null;
  let siblingTasks: Pick<Task, 'id' | 'name' | 'status'>[] = [];

  if (taskData.project_id) {
    if (projRes.error) {
      console.error('Error fetching project:', projRes.error);
    } else {
      project = projRes.data as Project;
    }
    siblingTasks = (siblingsRes.data ?? []) as Pick<Task, 'id' | 'name' | 'status'>[];
  }

  return {
    task: taskData as Task,
    tags,
    project,
    siblingTasks,
    sessions,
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
