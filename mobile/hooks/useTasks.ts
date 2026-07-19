import { useAuth } from '@/contexts/AuthContext';
import { getDb } from '@/lib/db';
import { supabase } from '@/lib/supabase-client';
import { calcElapsedSeconds } from '@/utils/timerMath';
import NetInfo from '@react-native-community/netinfo';
import { TASK_STATUS } from '@shared/constants/tasks';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import type { Task, TaskInsert } from '@shared/types';
import { calculateNextDueDate, calculateNextDueDateFromPattern } from '@shared/utils/recurrence';
import { type RecurrenceInterval, parseRecurrencePattern } from '@shared/validation/taskForm';
import * as Crypto from 'expo-crypto';
import { useCallback, useState } from 'react';
import Toast from 'react-native-toast-message';

export type UseTasksOptions = {
  onTasksChange?: (tasks: Task[]) => void;
};

const COMPLETED_CUTOFF_MS = 90 * 24 * 60 * 60 * 1000;

function now(): string {
  return new Date().toISOString();
}

function parseTaskRow(r: Task): Task {
  let pattern = null;
  if (r.recurrence_pattern) {
    try {
      const raw =
        typeof r.recurrence_pattern === 'string'
          ? JSON.parse(r.recurrence_pattern)
          : r.recurrence_pattern;
      pattern = parseRecurrencePattern(raw);
    } catch {
      pattern = null;
    }
  }
  return { ...r, recurrence_pattern: pattern };
}

export function useTasks(options?: UseTasksOptions) {
  const { session } = useAuth();
  const onTasksChange = options?.onTasksChange;
  const [tasks, setTasks] = useState<Task[]>([]);

  const setTasksWithNotify = useCallback(
    (updater: Task[] | ((prev: Task[]) => Task[])) => {
      setTasks((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        queueMicrotask(() => onTasksChange?.(next));
        return next;
      });
    },
    [onTasksChange]
  );
  const [loading, setLoading] = useState(true);
  const [error] = useState<{ message: string } | null>(null);

  const loadFromDb = useCallback(
    async (silent = false) => {
      if (!session?.user.id) {
        setLoading(false);
        return;
      }
      if (!silent) {
        setLoading(true);
      }
      try {
        const db = await getDb();
        const cutoff = new Date(Date.now() - COMPLETED_CUTOFF_MS).toISOString();
        const rows = await db.getAllAsync<Task>(
          `SELECT * FROM tasks
       WHERE user_id = ?
         AND (status != 'completed' OR completed_at >= ?)
       ORDER BY created_at DESC`,
          [session.user.id, cutoff]
        );
        setTasksWithNotify(rows.map(parseTaskRow));
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [session?.user.id, setTasksWithNotify]
  );

  const [olderCompletedLoaded, setOlderCompletedLoaded] = useState(false);

  const loadOlderCompleted = useCallback(async () => {
    if (!session?.user.id) return;
    const db = await getDb();
    const rows = await db.getAllAsync<Task>(
      `SELECT * FROM tasks WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC`,
      [session.user.id]
    );
    const parsed = rows.map(parseTaskRow);
    setTasksWithNotify((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const older = parsed.filter((t) => !existingIds.has(t.id));
      return [...prev, ...older];
    });
    setOlderCompletedLoaded(true);
  }, [session?.user.id, setTasksWithNotify]);

  useMountEffect(() => {
    loadFromDb();
  });

  const addTask = useCallback(
    async (taskData: Omit<TaskInsert, 'user_id'>) => {
      if (!session?.user.id) return { data: null, error: 'No user' };
      const db = await getDb();
      const ts = now();
      const task: Task = {
        id: Crypto.randomUUID(),
        user_id: session.user.id,
        actual_seconds: 0,
        started_at: null,
        completed_at: null,
        completion_notes: null,
        description: null,
        project_id: null,
        due_date: null,
        priority: null,
        recurrence_interval: null,
        recurrence_pattern: null,
        subtask_count: 0,
        subtask_completed_count: 0,
        ...taskData,
        created_at: ts,
        updated_at: ts,
      } as Task;

      await db.runAsync(`INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`, [
        task.id,
        task.user_id,
        task.name,
        task.status,
        task.priority,
        task.estimated_minutes,
        task.actual_seconds,
        task.started_at,
        task.completed_at,
        task.due_date,
        task.description,
        task.project_id,
        task.completion_notes,
        task.recurrence_interval,
        task.recurrence_pattern != null ? JSON.stringify(task.recurrence_pattern) : null,
        task.subtask_count,
        task.subtask_completed_count,
        task.created_at,
        task.updated_at,
      ]);
      setTasksWithNotify((prev) => [task, ...prev]);
      return { data: task, error: null };
    },
    [session?.user.id, setTasksWithNotify]
  );

  const updateTask = useCallback(
    async (id: string, updates: Partial<Task>) => {
      const db = await getDb();
      const ts = now();
      const fields = { ...updates, updated_at: ts };
      const keys = Object.keys(fields);
      const setClauses = keys.map((k) => `${k} = ?`).join(', ');
      const values: (string | number | boolean | null)[] = [
        ...Object.values(fields).map((v, i) => {
          // Serialize recurrence_pattern (jsonb) to TEXT for SQLite
          const key = keys[i];
          return key === 'recurrence_pattern' && v !== null
            ? JSON.stringify(v)
            : (v as string | number | boolean | null);
        }),
        0,
        id,
      ]; // synced = 0
      await db.runAsync(`UPDATE tasks SET ${setClauses}, synced = ? WHERE id = ?`, values);
      let updated: Task | null = null;
      setTasksWithNotify((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          updated = { ...t, ...fields };
          return updated as Task;
        })
      );
      return { data: updated as Task | null, error: null };
    },
    [setTasksWithNotify]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const net = await NetInfo.fetch();
      if (!net.isConnected) {
        Toast.show({
          type: 'error',
          text1: 'Failed to delete task',
          text2: 'Network connection required',
        });
        return { error: 'offline' };
      }
      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) return { error };
      const db = await getDb();
      await db.runAsync(`DELETE FROM tasks WHERE id = ?`, [id]);
      setTasksWithNotify((prev) => prev.filter((t) => t.id !== id));
      return { error: null };
    },
    [setTasksWithNotify]
  );

  const startTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return { data: null, error: 'Task not found' };
      const db = await getDb();
      const ts = now();
      await db.runAsync(
        `UPDATE tasks SET status = ?, started_at = ?, updated_at = ?, synced = 0 WHERE id = ?`,
        [TASK_STATUS.RUNNING, ts, ts, id]
      );
      const updated = { ...task, status: TASK_STATUS.RUNNING, started_at: ts, updated_at: ts };
      setTasksWithNotify((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { data: updated, error: null };
    },
    [tasks, setTasksWithNotify]
  );

  const pauseTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return { data: null, error: 'Task not found' };
      const db = await getDb();
      const ts = now();
      const totalSeconds = calcElapsedSeconds(task.started_at, task.actual_seconds ?? 0);
      await db.runAsync(
        `UPDATE tasks SET status = ?, started_at = NULL, actual_seconds = ?, updated_at = ?, synced = 0 WHERE id = ?`,
        [TASK_STATUS.PAUSED, totalSeconds, ts, id]
      );
      const updated = {
        ...task,
        status: TASK_STATUS.PAUSED,
        started_at: null,
        actual_seconds: totalSeconds,
        updated_at: ts,
      };
      setTasksWithNotify((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { data: updated, error: null };
    },
    [tasks, setTasksWithNotify]
  );

  const completeTask = useCallback(
    async (id: string, options?: { completion_notes?: string }) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return { data: null, error: 'Task not found' };
      const db = await getDb();
      const ts = now();
      const totalSeconds = calcElapsedSeconds(task.started_at, task.actual_seconds ?? 0);
      const notes = options?.completion_notes?.trim() || null;
      await db.runAsync(
        `UPDATE tasks SET status = ?, started_at = NULL, actual_seconds = ?, completed_at = ?, completion_notes = ?, updated_at = ?, synced = 0 WHERE id = ?`,
        [TASK_STATUS.COMPLETED, totalSeconds, ts, notes, ts, id]
      );
      const updated = {
        ...task,
        status: TASK_STATUS.COMPLETED,
        started_at: null,
        actual_seconds: totalSeconds,
        completed_at: ts,
        completion_notes: notes,
        updated_at: ts,
      };
      setTasksWithNotify((prev) => prev.map((t) => (t.id === id ? updated : t)));

      // Spawn recurrence — pattern takes priority over simple interval
      const pattern = parseRecurrencePattern(task.recurrence_pattern);
      const recurrence = task.recurrence_interval as RecurrenceInterval | null;
      if (pattern) {
        const nextDueDate = task.due_date
          ? calculateNextDueDateFromPattern(task.due_date, pattern)
          : null;
        await addTask({
          name: task.name,
          description: task.description,
          priority: task.priority,
          estimated_minutes: task.estimated_minutes,
          project_id: task.project_id,
          status: TASK_STATUS.PENDING,
          recurrence_interval: null,
          recurrence_pattern: pattern,
          due_date: nextDueDate,
        });
      } else if (recurrence) {
        const nextDueDate = task.due_date ? calculateNextDueDate(task.due_date, recurrence) : null;
        await addTask({
          name: task.name,
          description: task.description,
          priority: task.priority,
          estimated_minutes: task.estimated_minutes,
          project_id: task.project_id,
          status: TASK_STATUS.PENDING,
          recurrence_interval: recurrence,
          recurrence_pattern: null,
          due_date: nextDueDate,
        });
      }

      return { data: updated, error: null };
    },
    [tasks, addTask, setTasksWithNotify]
  );

  const markTaskInProgress = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      if (!task || task.status !== TASK_STATUS.COMPLETED) return { error: 'Not completed' };
      const db = await getDb();
      const ts = now();
      await db.runAsync(
        `UPDATE tasks SET status = ?, completed_at = NULL, completion_notes = NULL, updated_at = ?, synced = 0 WHERE id = ?`,
        [TASK_STATUS.PAUSED, ts, id]
      );
      const updated = {
        ...task,
        status: TASK_STATUS.PAUSED,
        completed_at: null,
        completion_notes: null,
        updated_at: ts,
      };
      setTasksWithNotify((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { data: updated, error: null };
    },
    [tasks, setTasksWithNotify]
  );

  const getTask = useCallback(async (id: string) => {
    const db = await getDb();
    const row = await db.getFirstAsync<Task>(`SELECT * FROM tasks WHERE id = ?`, [id]);
    return { data: row ?? undefined };
  }, []);

  const ensureTaskLoaded = useCallback(
    async (id: string, task?: Task | null) => {
      if (!session?.user.id) return;
      setTasksWithNotify((prev) => {
        if (prev.some((t) => t.id === id)) return prev;
        if (task) return [task, ...prev];
        return prev;
      });
      if (!task) {
        const { data } = await getTask(id);
        if (data)
          setTasksWithNotify((prev) => (prev.some((t) => t.id === id) ? prev : [data, ...prev]));
      }
    },
    [session?.user.id, getTask, setTasksWithNotify]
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
    refetch: loadFromDb,
    loadOlderCompleted,
    olderCompletedLoaded,
  };
}
