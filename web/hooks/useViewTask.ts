'use client';

import { createClient } from '@/lib/supabase/client';
import { TASK_STATUS } from '@shared/constants';
import { Project, Tag, Task } from '@shared/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export function useViewTask(id: string | undefined) {
  const supabase = useMemo(() => createClient(), []);

  const [task, setTask] = useState<Task | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [siblingTasks, setSiblingTasks] = useState<Pick<Task, 'id' | 'name' | 'status'>[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchTask = useCallback(async () => {
    if (!id) {
      setTask(null);
      setTags([]);
      setProject(null);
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
      setTask(null);
      setTags([]);
      setProject(null);
      setLoading(false);
      return;
    }
    setTask(taskData);

    const [tagsRes, taskTagsRes] = await Promise.all([
      supabase.from('tags').select('*').eq('user_id', taskData.user_id),
      supabase.from('task_tags').select('tag_id').eq('task_id', id),
    ]);
    if (tagsRes.error || taskTagsRes.error) {
      console.error('Error fetching tags:', tagsRes.error ?? taskTagsRes.error);
      setTask(null);
      setTags([]);
      setProject(null);
      setLoading(false);
      return;
    }

    const tagIdSet = new Set(taskTagsRes.data?.map((tt) => tt.tag_id) || []);
    setTags(tagsRes.data?.filter((t) => tagIdSet.has(t.id)) || []);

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
        setTask(null);
        setTags([]);
        setProject(null);
        setSiblingTasks([]);
        setLoading(false);
        return;
      }
      setProject(projRes.data);
      setSiblingTasks((siblingsRes.data as Pick<Task, 'id' | 'name' | 'status'>[]) ?? []);
    } else {
      setProject(null);
      setSiblingTasks([]);
    }

    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    queueMicrotask(() => void fetchTask());
  }, [fetchTask]);

  useEffect(() => {
    if (task?.status === TASK_STATUS.RUNNING) {
      intervalRef.current = setInterval(() => setNow(Date.now()), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [task?.status]);

  const handleStart = useCallback(async () => {
    if (!task || !id) return;
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: TASK_STATUS.RUNNING, started_at: new Date().toISOString() })
      .eq('id', id)
      .select('id');
    if (error || !data?.length) {
      console.error('Error starting task:', error);
      return;
    }
    await fetchTask();
  }, [task, id, supabase, fetchTask]);

  const handlePause = useCallback(async () => {
    if (!task || !id) return;
    const elapsed = task.started_at
      ? (task.actual_seconds || 0) +
        Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: TASK_STATUS.PAUSED, actual_seconds: elapsed, started_at: null })
      .eq('id', id)
      .select('id');
    if (error || !data?.length) {
      console.error('Error pausing task:', error);
      return;
    }
    await fetchTask();
  }, [task, id, supabase, fetchTask]);

  const handleComplete = useCallback(async () => {
    if (!task || !id) return;
    const elapsed = task.started_at
      ? (task.actual_seconds || 0) +
        Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;
    const { data, error } = await supabase
      .from('tasks')
      .update({
        status: TASK_STATUS.COMPLETED,
        actual_seconds: elapsed,
        started_at: null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');
    if (error || !data?.length) {
      console.error('Error completing task:', error);
      return;
    }
    await fetchTask();
  }, [task, id, supabase, fetchTask]);

  const handleReopen = useCallback(async () => {
    if (!task || !id) return;
    const { data, error } = await supabase
      .from('tasks')
      .update({ status: TASK_STATUS.PENDING, completed_at: null })
      .eq('id', id)
      .select('id');
    if (error || !data?.length) {
      console.error('Error reopening task:', error);
      return;
    }
    await fetchTask();
  }, [task, id, supabase, fetchTask]);

  return {
    task,
    tags,
    project,
    siblingTasks,
    loading,
    now,
    intervalRef,
    fetchTask,
    handleStart,
    handlePause,
    handleComplete,
    handleReopen,
  };
}
