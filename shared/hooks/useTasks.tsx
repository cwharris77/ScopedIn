import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { Task, TaskInsert } from "@shared/types";
import { TASK_STATUS } from "@shared/constants/tasks";
import type { RecurrenceInterval } from "@shared/validation/taskForm";
import { useCallback, useEffect, useState } from "react";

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

/**
 * Manages user-scoped task state and exposes CRUD and task-control helpers backed by Supabase.
 *
 * Maintains a local list of tasks with loading and error state, performs optimistic updates for responsiveness,
 * and provides operations for fetching, adding, updating, deleting, starting, pausing, completing, and reopening tasks.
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
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<MinimalPostgrestError | null>(null);

  const fetchTasks = useCallback(async (silent = false) => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }

    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

    if (!silent) setLoading(true);
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("user_id", session.user.id)
      .or(`status.neq.completed,completed_at.gte.${cutoff}`)
      .order("created_at", { ascending: false });

    if (error) {
      setError(error);
    } else {
      setTasks(data || []);
    }
    if (!silent) setLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const getTask = useCallback(
    async (id: string) => {
      if (!session?.user.id) {
        setLoading(false);
        return { data: undefined, error: undefined };
      }

      setLoading(true);
      const { data, error } = await supabase
        .from("tasks")
        .select()
        .eq("id", id)
        .maybeSingle();

      if (error) {
        setError(error);
        return { error };
      }
      setLoading(false);
      return { data };
    },
    [session?.user.id]
  );

  /** Ensure a task is in the list (e.g. for task detail pages). Uses provided task or fetches if missing. */
  const ensureTaskLoaded = useCallback(
    async (id: string, task?: Task | null) => {
      if (!session?.user.id) return;
      setTasks((prev) => {
        if (prev.some((t) => t.id === id)) return prev;
        if (task) return [task, ...prev];
        return prev;
      });
      if (!task) {
        const result = await getTask(id);
        const data = result && 'data' in result ? result.data : undefined;
        if (data) {
          setTasks((prev) => (prev.some((t) => t.id === id) ? prev : [data, ...prev]));
        }
      }
    },
    [session?.user.id, getTask]
  );

  const addTask = useCallback(
    async (taskData: Omit<TaskInsert, "user_id">) => {
      if (!session?.user.id) return { data: null, error: "No user" };

      const { data, error } = await supabase
        .from("tasks")
        .insert({
          ...taskData,
          user_id: session.user.id,
        })
        .select()
        .single();

      if (!error && data) {
        // Manually add to the beginning of the list
        setTasks((prev) => [data, ...prev]);
      }

      return { data, error };
    },
    [session?.user.id]
  );

  const updateTask = useCallback(async (id: string, updates: Partial<Task>) => {
    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (!error && data) {
      setTasks((prev) => prev.map((task) => (task.id === id ? data : task)));
    }

    return { data, error };
  }, []);

  const deleteTask = useCallback(async (id: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", id);

    if (!error) {
      setTasks((prev) => prev.filter((task) => task.id !== id));
    }

    return { error };
  }, []);

  /**
   * Pause a running task - elapsed time calculated server-side via RPC
   */
  const pauseTask = useCallback(
    async (id: string) => {
      if (!session?.user.id) return { data: null, error: 'No user' };

      const task = tasks.find((t) => t.id === id);
      if (!task || !task.started_at) return { error: 'Task not running' };

      // Optimistic update with client-side estimate for immediate feedback
      const start = new Date(task.started_at).getTime();
      const delta = Math.max(0, Math.floor((Date.now() - start) / 1000));
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, status: TASK_STATUS.PAUSED, started_at: null, actual_seconds: (t.actual_seconds || 0) + delta }
            : t
        )
      );

      const { data, error } = await supabase.rpc('pause_task', {
        p_task_id: id,
        p_user_id: session.user.id,
      });

      if (error) {
        console.error('Error pausing task:', error);
        await fetchTasks();
        return { data: null, error };
      }

      if (data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? (data as Task) : t)));
      }

      return { data: data as Task, error: null };
    },
    [tasks, session?.user.id, fetchTasks]
  );

  /**
   * Start a task timer - atomically pauses any other running task via RPC
   */
  const startTask = useCallback(
    async (id: string) => {
      if (!session?.user.id) return { data: null, error: 'No user' };

      // Optimistic update: pause any running task, start this one
      const now = new Date().toISOString();
      setTasks((prev) =>
        prev.map((task) => {
          if (task.id === id) return { ...task, status: TASK_STATUS.RUNNING, started_at: now };
          if (task.status === TASK_STATUS.RUNNING)
            return { ...task, status: TASK_STATUS.PAUSED, started_at: null };
          return task;
        })
      );

      const { data, error } = await supabase.rpc('start_task', {
        p_task_id: id,
        p_user_id: session.user.id,
      });

      if (error) {
        console.error('Error starting task:', error);
        await fetchTasks();
        return { data: null, error };
      }

      // data is an array of updated rows (paused task + started task)
      // Keep our optimistic started_at for the started task — server uses now() when RPC executes,
      // which is 2–3s later due to latency, causing the timer to jump back or appear delayed.
      if (data) {
        const rows = data as Task[];
        const startedRow = rows.find((r) => r.id === id);
        setTasks((prev) => {
          const hasTask = prev.some((t) => t.id === id);
          const merged = prev.map((task) => {
            const updated = rows.find((r) => r.id === task.id);
            if (!updated) return task;
            if (task.id === id && updated.started_at) {
              return { ...updated, started_at: now };
            }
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
    [session?.user.id, fetchTasks]
  );

  /**
   * Complete a task - elapsed time calculated server-side via RPC
   */
  const completeTask = useCallback(
    async (id: string, options?: { completion_notes?: string }) => {
      if (!session?.user.id) return { data: null, error: 'No user' };

      const task = tasks.find((t) => t.id === id);
      if (!task) return { error: 'Task not found' };

      const completionNotes =
        options?.completion_notes != null && options.completion_notes.trim() !== ''
          ? options.completion_notes.trim()
          : null;

      // Optimistic update with client-side estimate for immediate feedback
      const now = new Date().toISOString();
      let optimisticSeconds = task.actual_seconds || 0;
      if (task.status === TASK_STATUS.RUNNING && task.started_at) {
        const delta = Math.max(0, Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000));
        optimisticSeconds += delta;
      }
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, status: TASK_STATUS.COMPLETED, started_at: null, actual_seconds: optimisticSeconds, completed_at: now, completion_notes: completionNotes }
            : t
        )
      );

      const { data, error } = await supabase.rpc('complete_task', {
        p_task_id: id,
        p_user_id: session.user.id,
        p_completion_notes: completionNotes ?? undefined,
      });

      if (error) {
        console.error('Error completing task:', error);
        await fetchTasks();
        return { data: null, error };
      }

      if (data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? (data as Task) : t)));
      }

      // Spawn next recurrence instance immediately after completion
      const recurrence = task.recurrence_interval as RecurrenceInterval | null;
      if (!error && recurrence) {
        let nextDueDate: string | null = null;
        if (task.due_date) {
          // Parse YYYY-MM-DD as UTC to avoid timezone shifts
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
            console.error('Error spawning recurrence task:', addError);
            await fetchTasks();
            return { data: null, error: addError };
          }
        } catch (err) {
          console.error('Error spawning recurrence task:', err);
          await fetchTasks();
          return { data: null, error: err instanceof Error ? err : new Error(String(err)) };
        }
      }

      return { data: data as Task, error: null };
    },
    [tasks, session?.user.id, fetchTasks, addTask]
  );

  /**
   * Mark a completed task as in progress (reopen)
   */
  const markTaskInProgress = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return { error: "Task not found" };
      if (task.status !== TASK_STATUS.COMPLETED) return { error: "Task not completed" };

      const updates = {
        status: TASK_STATUS.PAUSED,
        completed_at: null,
        completion_notes: null,
      };

      // Optimistic update
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status: TASK_STATUS.PAUSED,
                completed_at: null,
                completion_notes: null,
              }
            : t
        )
      );

      const { data, error } = await supabase
        .from("tasks")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error("Error marking task in progress:", error);
        await fetchTasks();
      } else if (data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? data : t)));
      }

      return { data, error };
    },
    [tasks, fetchTasks]
  );

  return {
    tasks,
    loading,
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
    refetch: fetchTasks,
  };
}
