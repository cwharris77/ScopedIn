'use client';

import { createClient } from '@/lib/supabase/client';
import { TASK_STATUS } from '@shared/constants';
import { useNow } from '@shared/hooks/useNow';
import { useTasks } from '@shared/hooks/useTasks';
import { type TaskSession } from '@shared/hooks/useTaskSessions';
import { getElapsedSecondsWithNow } from '@shared/utils/time';
import { Project, Tag, Task } from '@shared/types';
import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Provides view-model state and actions for inspecting and controlling a single task.
 *
 * Loads task details (from context or remote), associated tags, project, sibling tasks, and sessions;
 * exposes derived values (elapsed time, clock) and action handlers to start, pause, complete, or reopen the task.
 *
 * @param id - The task ID to view; when `undefined` the hook clears loaded task-related state.
 * @returns An object with:
 *  - `task`: the task object (from context or fetched), or `null`
 *  - `tags`: tags associated with the task
 *  - `project`: the task's project, or `null`
 *  - `siblingTasks`: up to 8 other tasks in the same project (id, name, status)
 *  - `sessions`: all task sessions ordered by start time
 *  - `loading`: whether task detail is being loaded
 *  - `now`: current clock value used for live elapsed computation
 *  - `elapsed`: elapsed seconds for the task computed with `now`
 *  - `fetchTask`: function to re-fetch task detail
 *  - `handleStart`: starts the task
 *  - `handlePause`: pauses the task
 *  - `handleComplete`: completes the task (accepts optional `{ completion_notes?: string }`)
 *  - `handleReopen`: marks the task back in progress
 */
export function useViewTask(id: string | undefined) {
  const supabase = useMemo(() => createClient(), []);
  const { tasks, startTask, pauseTask, completeTask, markTaskInProgress, ensureTaskLoaded } =
    useTasks();

  const [tags, setTags] = useState<Tag[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [siblingTasks, setSiblingTasks] = useState<Pick<Task, 'id' | 'name' | 'status'>[]>([]);
  const [sessions, setSessions] = useState<TaskSession[]>([]);
  const [fetchedTask, setFetchedTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);

  const taskFromContext = id ? tasks.find((t) => t.id === id) : null;
  const task = taskFromContext ?? fetchedTask;

  const fetchDetail = useCallback(async () => {
    if (!id) {
      setFetchedTask(null);
      setTags([]);
      setProject(null);
      setSiblingTasks([]);
      setSessions([]);
      setLoading(false);
      return;
    }
    const { data: taskData, error: taskError } = await supabase
      .from('tasks')
      .select('*')
      .eq('id', id)
      .single();
    if (taskError || !taskData) {
      console.error('Error fetching task:', taskError);
      setFetchedTask(null);
      setTags([]);
      setProject(null);
      setSiblingTasks([]);
      setSessions([]);
      setLoading(false);
      return;
    }
    setFetchedTask(taskData);

    const [tagsRes, taskTagsRes, sessionsRes] = await Promise.all([
      supabase.from('tags').select('*').eq('user_id', taskData.user_id),
      supabase.from('task_tags').select('tag_id').eq('task_id', id),
      // TODO: Run "supabase gen types" after migration is applied and replace any-cast
      // with typed client. task_sessions table exists but types may be stale.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase as any)
        .from('task_sessions')
        .select('*')
        .eq('task_id', id)
        .order('started_at', { ascending: true }),
    ]);
    if (tagsRes.error || taskTagsRes.error) {
      console.error('Error fetching tags:', tagsRes.error ?? taskTagsRes.error);
      setFetchedTask(null);
      setTags([]);
      setProject(null);
      setSessions([]);
      setLoading(false);
      return;
    }

    const tagIdSet = new Set(taskTagsRes.data?.map((tt) => tt.tag_id) || []);
    setTags(tagsRes.data?.filter((t) => tagIdSet.has(t.id)) || []);
    setSessions((sessionsRes.data ?? []) as TaskSession[]);

    if (taskData.project_id) {
      const [projRes, siblingsRes] = await Promise.all([
        supabase.from('projects').select('*').eq('id', taskData.project_id).single(),
        supabase
          .from('tasks')
          .select('id, name, status')
          .eq('project_id', taskData.project_id)
          .neq('id', id)
          .limit(8),
      ]);
      if (projRes.error) {
        console.error('Error fetching project:', projRes.error);
        setProject(null);
        setSiblingTasks([]);
      } else {
        setProject(projRes.data);
        setSiblingTasks((siblingsRes.data as Pick<Task, 'id' | 'name' | 'status'>[]) ?? []);
      }
    } else {
      setProject(null);
      setSiblingTasks([]);
    }

    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    queueMicrotask(() => void fetchDetail());
  }, [fetchDetail]);

  useEffect(() => {
    if (id && fetchedTask) {
      ensureTaskLoaded(id, fetchedTask);
    }
  }, [id, fetchedTask, ensureTaskLoaded]);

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
    loading,
    now,
    elapsed,
    fetchTask: fetchDetail,
    handleStart,
    handlePause,
    handleComplete,
    handleReopen,
  };
}
