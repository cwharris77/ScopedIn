import { useAuth } from "@/contexts/AuthContext";
import { supabase, Task, TaskInsert } from "@/lib/supabase";
import { TASK_STATUS } from "@shared/constants/tasks";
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

export function useTasks() {
  const { session } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<MinimalPostgrestError | null>(null);

  const fetchTasks = useCallback(async () => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }

    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

    setLoading(true);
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
    setLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const getTask = useCallback(
    async (id: string) => {
      if (!session?.user.id) {
        setLoading(false);
        return;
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
   * Pause a running task - accumulates elapsed time
   */
  const pauseTask = useCallback(
    async (id: string) => {
      // Get current task to calculate elapsed time
      const task = tasks.find((t) => t.id === id);
      if (!task || !task.started_at) return { error: "Task not running" };

      const start = new Date(task.started_at).getTime();
      // Prevent negative delta
      const delta = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const newActualSeconds = (task.actual_seconds || 0) + delta;

      // Optimistic update
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status: TASK_STATUS.PAUSED,
                started_at: null,
                actual_seconds: newActualSeconds,
              }
            : t
        )
      );

      const { data, error } = await supabase
        .from("tasks")
        .update({
          status: TASK_STATUS.PAUSED,
          started_at: null,
          actual_seconds: newActualSeconds,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        console.error("Error pausing task:", error);
        await fetchTasks();
      } else if (data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? data : t)));
      }

      return { data, error };
    },
    [tasks, fetchTasks]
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
      if (data) {
        const rows = data as Task[];
        setTasks((prev) =>
          prev.map((task) => {
            const updated = rows.find((r) => r.id === task.id);
            return updated ?? task;
          })
        );
      }

      const started = (data as Task[])?.find((r) => r.id === id) ?? null;
      return { data: started, error: null };
    },
    [session?.user.id, fetchTasks]
  );

  /**
   * Complete a task
   */
  const completeTask = useCallback(
    async (id: string, options?: { completion_notes?: string }) => {
      // Get current task to calculate final elapsed time
      const task = tasks.find((t) => t.id === id);
      if (!task) return { error: "Task not found" };

      let finalActualSeconds = task.actual_seconds || 0;

      // If task was running, add the current session time
      if (task.status === TASK_STATUS.RUNNING && task.started_at) {
        const start = new Date(task.started_at).getTime();
        const delta = Math.max(0, Math.floor((Date.now() - start) / 1000));
        finalActualSeconds += delta;
      }

      const now = new Date().toISOString();
      const completionNotes =
        options?.completion_notes != null &&
        options.completion_notes.trim() !== ""
          ? options.completion_notes.trim()
          : undefined;

      const updates: Record<string, unknown> = {
        status: TASK_STATUS.COMPLETED,
        started_at: null,
        actual_seconds: finalActualSeconds,
        completed_at: now,
        ...(completionNotes != null
          ? { completion_notes: completionNotes }
          : {}),
      };

      // Optimistic update
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status: TASK_STATUS.COMPLETED,
                started_at: null,
                actual_seconds: finalActualSeconds,
                completed_at: now,
                ...(completionNotes != null
                  ? { completion_notes: completionNotes }
                  : {}),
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
        console.error("Error completing task:", error);
        await fetchTasks();
      } else if (data) {
        setTasks((prev) => prev.map((t) => (t.id === id ? data : t)));
      }

      return { data, error };
    },
    [tasks, fetchTasks]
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
    startTask,
    pauseTask,
    completeTask,
    markTaskInProgress,
    refetch: fetchTasks,
  };
}
