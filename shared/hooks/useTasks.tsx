import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { Task, TaskInsert } from '@shared/types';
import { TASK_STATUS } from '@shared/constants/tasks';
import type { RecurrenceInterval } from '@shared/validation/taskForm';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Minimal error interface to avoid direct dependency on @supabase/supabase-js
 * which causes build issues in some environments.
 */
export interface MinimalPostgrestError {
  message: string;
  details: string;
  hint: string;
  code: string;
}

const TASKS_QUERY_KEY = ['tasks'] as const;

function tasksQueryKey(userId: string | undefined) {
  return [...TASKS_QUERY_KEY, userId] as const;
}

async function fetchTasks(userId: string) {
  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId)
    .or(`status.neq.completed,completed_at.gte.${cutoff}`)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

/**
 * Manages user-scoped task state and exposes CRUD and task-control helpers backed by Supabase.
 *
 * Uses TanStack Query for caching, deduplication, and refetch-on-focus.
 *
 * @returns An object containing:
 * - `tasks`: the current array of `Task` objects
 * - `loading`: `true` while a fetch is in progress
 * - `error`: `MinimalPostgrestError | null` for the last API error
 * - `addTask`, `updateTask`, `deleteTask`: CRUD helpers
 * - `getTask`, `ensureTaskLoaded`, `refetch`: retrieval and preload helpers
 * - `startTask`, `pauseTask`, `completeTask`, `markTaskInProgress`: RPC-driven task control helpers
 */
export function useTasks() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const key = tasksQueryKey(userId);

  const {
    data: tasks = [],
    isPending,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: () => fetchTasks(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  const error = queryError
    ? ({
        message: (queryError as unknown as MinimalPostgrestError).message ?? String(queryError),
        details: (queryError as unknown as MinimalPostgrestError).details ?? '',
        hint: (queryError as unknown as MinimalPostgrestError).hint ?? '',
        code: (queryError as unknown as MinimalPostgrestError).code ?? '',
      } as MinimalPostgrestError)
    : null;

  const invalidateTasks = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: TASKS_QUERY_KEY });
  }, [queryClient]);

  const getTask = useCallback(
    async (id: string) => {
      if (!userId) return { data: undefined, error: undefined };
      const { data, error } = await supabase
        .from('tasks')
        .select()
        .eq('id', id)
        .maybeSingle();
      if (error) return { error };
      return { data };
    },
    [userId]
  );

  const ensureTaskLoaded = useCallback(
    async (id: string, task?: Task | null) => {
      if (!userId) return;
      const current = queryClient.getQueryData<Task[]>(key);
      if (current?.some((t) => t.id === id)) return;
      if (task) {
        queryClient.setQueryData<Task[]>(key, (old) =>
          old ? [task, ...old.filter((t) => t.id !== id)] : [task]
        );
        return;
      }
      const result = await getTask(id);
      const data = result && 'data' in result ? result.data : undefined;
      if (data) {
        queryClient.setQueryData<Task[]>(key, (old) =>
          old ? [data, ...old.filter((t) => t.id !== id)] : [data]
        );
      }
    },
    [userId, key, queryClient, getTask]
  );

  const addTaskMutation = useMutation({
    mutationFn: async (taskData: Omit<TaskInsert, 'user_id'>) => {
      const { data, error } = await supabase
        .from('tasks')
        .insert({ ...taskData, user_id: userId! })
        .select()
        .single();
      if (error) throw error;
      return data as Task;
    },
    onSuccess: (newTask) => {
      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? [newTask, ...old] : [newTask]
      );
    },
  });

  const addTask = useCallback(
    async (taskData: Omit<TaskInsert, 'user_id'>) => {
      if (!userId) return { data: null, error: 'No user' };
      try {
        const data = await addTaskMutation.mutateAsync(taskData);
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [userId, addTaskMutation]
  );

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Task> }) => {
      const { data, error } = await supabase
        .from('tasks')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as Task;
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? old.map((t) => (t.id === updated.id ? updated : t)) : old
      );
    },
  });

  const updateTask = useCallback(
    async (id: string, updates: Partial<Task>) => {
      try {
        const data = await updateTaskMutation.mutateAsync({ id, updates });
        return { data, error: null };
      } catch (err) {
        return { data: null, error: err };
      }
    },
    [updateTaskMutation]
  );

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (deletedId) => {
      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? old.filter((t) => t.id !== deletedId) : old
      );
    },
  });

  const deleteTask = useCallback(
    async (id: string) => {
      try {
        await deleteTaskMutation.mutateAsync(id);
        return { error: null };
      } catch (err) {
        return { error: err };
      }
    },
    [deleteTaskMutation]
  );

  const pauseTask = useCallback(
    async (id: string) => {
      if (!userId) return { data: null, error: 'No user' };
      const cached = queryClient.getQueryData<Task[]>(key);
      const task = cached?.find((t) => t.id === id);
      if (!task || !task.started_at) return { error: 'Task not running' };

      const start = new Date(task.started_at).getTime();
      const delta = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const optimistic = {
        ...task,
        status: TASK_STATUS.PAUSED,
        started_at: null,
        actual_seconds: (task.actual_seconds || 0) + delta,
      };

      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? old.map((t) => (t.id === id ? optimistic : t)) : old
      );

      const { data, error } = await supabase.rpc('pause_task', {
        p_task_id: id,
        p_user_id: userId,
      });

      if (error) {
        invalidateTasks();
        return { data: null, error };
      }
      if (data) {
        queryClient.setQueryData<Task[]>(key, (old) =>
          old ? old.map((t) => (t.id === id ? (data as Task) : t)) : old
        );
      }
      return { data: data as Task, error: null };
    },
    [userId, key, queryClient, invalidateTasks]
  );

  const startTask = useCallback(
    async (id: string) => {
      if (!userId) return { data: null, error: 'No user' };
      const now = new Date().toISOString();

      queryClient.setQueryData<Task[]>(key, (old) =>
        old
          ? old.map((t) => {
              if (t.id === id) return { ...t, status: TASK_STATUS.RUNNING, started_at: now };
              if (t.status === TASK_STATUS.RUNNING)
                return { ...t, status: TASK_STATUS.PAUSED, started_at: null };
              return t;
            })
          : old
      );

      const { data, error } = await supabase.rpc('start_task', {
        p_task_id: id,
        p_user_id: userId,
      });

      if (error) {
        invalidateTasks();
        return { data: null, error };
      }

      if (data) {
        const rows = data as Task[];
        const rowMap = new Map(rows.map((r) => [r.id, r]));
        const startedRow = rowMap.get(id);
        queryClient.setQueryData<Task[]>(key, (old) => {
          if (!old) return old;
          const hasTask = old.some((t) => t.id === id);
          const merged = old.map((t) => {
            const updated = rowMap.get(t.id);
            if (!updated) return t;
            if (t.id === id && updated.started_at)
              return { ...updated, started_at: now };
            return updated;
          });
          if (startedRow && !hasTask) {
            return [{ ...startedRow, started_at: now }, ...merged];
          }
          return merged;
        });
      }

      const started = (data as Task[])?.find((r) => r.id === id) ?? null;
      return { data: started, error: null };
    },
    [userId, key, queryClient, invalidateTasks]
  );

  const completeTask = useCallback(
    async (id: string, options?: { completion_notes?: string }) => {
      if (!userId) return { data: null, error: 'No user' };
      const cached = queryClient.getQueryData<Task[]>(key);
      const task = cached?.find((t) => t.id === id);
      if (!task) return { error: 'Task not found' };

      const completionNotes =
        options?.completion_notes != null && options.completion_notes.trim() !== ''
          ? options.completion_notes.trim()
          : null;

      const now = new Date().toISOString();
      let optimisticSeconds = task.actual_seconds || 0;
      if (task.status === TASK_STATUS.RUNNING && task.started_at) {
        optimisticSeconds += Math.max(
          0,
          Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000)
        );
      }
      const optimistic = {
        ...task,
        status: TASK_STATUS.COMPLETED,
        started_at: null,
        actual_seconds: optimisticSeconds,
        completed_at: now,
        completion_notes: completionNotes,
      };

      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? old.map((t) => (t.id === id ? optimistic : t)) : old
      );

      const { data, error } = await supabase.rpc('complete_task', {
        p_task_id: id,
        p_user_id: userId,
        p_completion_notes: completionNotes ?? undefined,
      });

      if (error) {
        invalidateTasks();
        return { data: null, error };
      }

      if (data) {
        queryClient.setQueryData<Task[]>(key, (old) =>
          old ? old.map((t) => (t.id === id ? (data as Task) : t)) : old
        );
      }

      const recurrence = task.recurrence_interval as RecurrenceInterval | null;
      if (!error && recurrence) {
        let nextDueDate: string | null = null;
        if (task.due_date) {
          const [y, m, day] = task.due_date.split('-').map(Number);
          const d = new Date(Date.UTC(y, m - 1, day));
          if (recurrence === 'daily') {
            d.setUTCDate(d.getUTCDate() + 1);
          } else if (recurrence === 'weekly') {
            d.setUTCDate(d.getUTCDate() + 7);
          } else if (recurrence === 'monthly') {
            const origDay = d.getUTCDate();
            const targetYear = d.getUTCFullYear();
            const targetMonth = d.getUTCMonth() + 1;
            const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
            d.setUTCFullYear(targetYear);
            d.setUTCMonth(targetMonth);
            d.setUTCDate(Math.min(origDay, lastDay));
          }
          nextDueDate = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
        }
        try {
          const { error: addError } = await addTask({
            name: task.name,
            description: task.description,
            priority: task.priority,
            estimated_minutes: task.estimated_minutes,
            project_id: task.project_id,
            status: TASK_STATUS.PENDING,
            recurrence_interval: recurrence,
            due_date: nextDueDate,
          });
          if (addError) {
            invalidateTasks();
            return { data: null, error: addError };
          }
        } catch (err) {
          invalidateTasks();
          return {
            data: null,
            error: err instanceof Error ? err : new Error(String(err)),
          };
        }
      }

      return { data: data as Task, error: null };
    },
    [userId, key, queryClient, addTask, invalidateTasks]
  );

  const markTaskInProgress = useCallback(
    async (id: string) => {
      const cached = queryClient.getQueryData<Task[]>(key);
      const task = cached?.find((t) => t.id === id);
      if (!task) return { error: 'Task not found' };
      if (task.status !== TASK_STATUS.COMPLETED) return { error: 'Task not completed' };

      const optimistic = {
        ...task,
        status: TASK_STATUS.PAUSED,
        completed_at: null,
        completion_notes: null,
      };

      queryClient.setQueryData<Task[]>(key, (old) =>
        old ? old.map((t) => (t.id === id ? optimistic : t)) : old
      );

      const { data, error } = await supabase
        .from('tasks')
        .update({
          status: TASK_STATUS.PAUSED,
          completed_at: null,
          completion_notes: null,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        invalidateTasks();
        return { data, error };
      }
      if (data) {
        queryClient.setQueryData<Task[]>(key, (old) =>
          old ? old.map((t) => (t.id === id ? (data as Task) : t)) : old
        );
      }
      return { data, error };
    },
    [key, queryClient, invalidateTasks]
  );

  return {
    tasks,
    loading: !!userId && isPending,
    error,
    addTask,
    updateTask,
    deleteTask,
    getTask,
    ensureTaskLoaded,
    startTask,
    pauseTask,
    completeTask,
    markTaskInProgress,
    refetch,
  };
}
