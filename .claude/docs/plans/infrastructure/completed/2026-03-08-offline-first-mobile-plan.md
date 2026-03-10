# Offline-First Mobile Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace Supabase-direct task operations on mobile with a local SQLite layer that syncs to Supabase when online.

**Architecture:** All reads/writes go to a local SQLite database first. A sync service pushes unsynced rows to Supabase and pulls remote changes on reconnect, foreground, and a 30s interval. Last `updated_at` wins on conflict. Web is untouched.

**Tech Stack:** `expo-sqlite` (local DB), `@react-native-async-storage/async-storage` (last_synced_at), `@react-native-community/netinfo` (already installed), `react-native-toast-message` (already installed), Supabase JS client.

**Design doc:** `.claude/docs/plans/2026-03-08-offline-first-mobile.md`

---

## Task 1: Install expo-sqlite

**Files:**
- Modify: `mobile/package.json` (via expo install)

**Step 1: Install**

```bash
npx expo install expo-sqlite
```

**Step 2: Verify**

```bash
grep expo-sqlite mobile/package.json
```
Expected: `"expo-sqlite": "15.x.x"` (SDK 55 compatible)

**Step 3: Commit**

```bash
git add mobile/package.json package-lock.json
git commit -m "chore: install expo-sqlite for offline-first task storage"
```

---

## Task 2: SQLite database setup

**Files:**
- Create: `mobile/lib/db.ts`

**Step 1: Create `mobile/lib/db.ts`**

```ts
import * as SQLite from 'expo-sqlite';

let _db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db;
  _db = await SQLite.openDatabaseAsync('scopedin.db');
  await _db.execAsync(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      status TEXT NOT NULL,
      priority INTEGER,
      category TEXT,
      estimated_minutes INTEGER,
      actual_seconds INTEGER DEFAULT 0,
      started_at TEXT,
      completed_at TEXT,
      due_date TEXT,
      description TEXT,
      project_id TEXT,
      completion_notes TEXT,
      recurrence_interval TEXT,
      subtask_count INTEGER DEFAULT 0,
      subtask_completed_count INTEGER DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks (user_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_synced ON tasks (synced);
  `);
  return _db;
}
```

**Step 2: Typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add mobile/lib/db.ts
git commit -m "feat: add SQLite db setup for offline task storage"
```

---

## Task 3: Sync merge logic (TDD)

This is a pure function — no DB, no network — fully unit testable.

**Files:**
- Create: `mobile/services/syncMerge.ts`
- Create: `tests/unit/mobile/services/syncMerge.test.ts`

**Step 1: Write the failing tests**

```ts
// tests/unit/mobile/services/syncMerge.test.ts
import { mergeTasks, type LocalTask, type RemoteTask } from '../../../mobile/services/syncMerge';

const base = {
  id: '1',
  user_id: 'u1',
  name: 'Task',
  status: 'pending',
  priority: 5,
  category: 'work',
  estimated_minutes: 30,
  actual_seconds: 0,
  started_at: null,
  completed_at: null,
  due_date: null,
  description: null,
  project_id: null,
  completion_notes: null,
  recurrence_interval: null,
  subtask_count: 0,
  subtask_completed_count: 0,
  created_at: '2026-01-01T00:00:00Z',
};

describe('mergeTasks', () => {
  it('adds new remote task not present locally', () => {
    const remote: RemoteTask[] = [{ ...base, updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks([], remote);
    expect(toUpsertLocally).toHaveLength(1);
    expect(toUpsertLocally[0].id).toBe('1');
  });

  it('keeps local task when local updated_at is newer', () => {
    const local: LocalTask[] = [{ ...base, updated_at: '2026-01-03T00:00:00Z', synced: 0 }];
    const remote: RemoteTask[] = [{ ...base, updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(0);
  });

  it('overwrites local task when remote updated_at is newer', () => {
    const local: LocalTask[] = [{ ...base, name: 'Old name', updated_at: '2026-01-01T00:00:00Z', synced: 1 }];
    const remote: RemoteTask[] = [{ ...base, name: 'New name', updated_at: '2026-01-02T00:00:00Z' }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(1);
    expect(toUpsertLocally[0].name).toBe('New name');
  });

  it('keeps local when updated_at is equal (local wins on tie)', () => {
    const ts = '2026-01-02T00:00:00Z';
    const local: LocalTask[] = [{ ...base, updated_at: ts, synced: 0 }];
    const remote: RemoteTask[] = [{ ...base, updated_at: ts }];
    const { toUpsertLocally } = mergeTasks(local, remote);
    expect(toUpsertLocally).toHaveLength(0);
  });
});
```

**Step 2: Run tests — verify they fail**

```bash
npx vitest run tests/unit/mobile/services/syncMerge.test.ts
```
Expected: FAIL — `Cannot find module`

**Step 3: Implement `mobile/services/syncMerge.ts`**

```ts
import type { Task } from '@/lib/supabase';

export type LocalTask = Task & { synced: number };
export type RemoteTask = Task;

export type MergeResult = {
  toUpsertLocally: LocalTask[];
};

export function mergeTasks(localTasks: LocalTask[], remoteTasks: RemoteTask[]): MergeResult {
  const localMap = new Map(localTasks.map((t) => [t.id, t]));
  const toUpsertLocally: LocalTask[] = [];

  for (const remote of remoteTasks) {
    const local = localMap.get(remote.id);
    if (!local || local.updated_at < remote.updated_at) {
      toUpsertLocally.push({ ...remote, synced: 1 });
    }
  }

  return { toUpsertLocally };
}
```

**Step 4: Run tests — verify they pass**

```bash
npx vitest run tests/unit/mobile/services/syncMerge.test.ts
```
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add mobile/services/syncMerge.ts tests/unit/mobile/services/syncMerge.test.ts
git commit -m "feat: add sync merge logic with unit tests"
```

---

## Task 4: Timer math utilities (TDD)

Extract the elapsed-time calculation into a pure function so it's testable and reused by both `useTasks` and `syncService`.

**Files:**
- Create: `mobile/utils/timerMath.ts`
- Create: `tests/unit/mobile/utils/timerMath.test.ts`

**Step 1: Write failing tests**

```ts
// tests/unit/mobile/utils/timerMath.test.ts
import { calcElapsedSeconds } from '../../../mobile/utils/timerMath';

describe('calcElapsedSeconds', () => {
  it('returns 0 when started_at is null', () => {
    expect(calcElapsedSeconds(null, 0)).toBe(0);
  });

  it('adds elapsed time to existing actual_seconds', () => {
    const startedAt = new Date(Date.now() - 60_000).toISOString(); // 60s ago
    const result = calcElapsedSeconds(startedAt, 30);
    expect(result).toBeGreaterThanOrEqual(89);
    expect(result).toBeLessThanOrEqual(91);
  });

  it('handles zero actual_seconds', () => {
    const startedAt = new Date(Date.now() - 10_000).toISOString();
    const result = calcElapsedSeconds(startedAt, 0);
    expect(result).toBeGreaterThanOrEqual(9);
    expect(result).toBeLessThanOrEqual(11);
  });
});
```

**Step 2: Run tests — verify they fail**

```bash
npx vitest run tests/unit/mobile/utils/timerMath.test.ts
```
Expected: FAIL — `Cannot find module`

**Step 3: Implement `mobile/utils/timerMath.ts`**

```ts
/**
 * Calculates total actual_seconds by adding elapsed time since started_at
 * to the existing accumulated seconds.
 */
export function calcElapsedSeconds(startedAt: string | null, actualSeconds: number): number {
  if (!startedAt) return actualSeconds;
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  return actualSeconds + elapsed;
}
```

**Step 4: Run tests — verify they pass**

```bash
npx vitest run tests/unit/mobile/utils/timerMath.test.ts
```
Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add mobile/utils/timerMath.ts tests/unit/mobile/utils/timerMath.test.ts
git commit -m "feat: add timer math utility with unit tests"
```

---

## Task 5: Local-first useTasks hook

Replaces `shared/hooks/useTasks.tsx` on mobile. Same return interface — nothing above the hook layer changes.

**Files:**
- Create: `mobile/hooks/useTasks.ts`

**Step 1: Create `mobile/hooks/useTasks.ts`**

```ts
import { useAuth } from '@/contexts/AuthContext';
import { getDb } from '@/lib/db';
import type { Task, TaskInsert } from '@/lib/supabase';
import { supabase } from '@/lib/supabase';
import { calcElapsedSeconds } from '@/utils/timerMath';
import { TASK_STATUS } from '@shared/constants/tasks';
import type { RecurrenceInterval } from '@shared/validation/taskForm';
import NetInfo from '@react-native-community/netinfo';
import Toast from 'react-native-toast-message';
import { useCallback, useEffect, useState } from 'react';

const COMPLETED_CUTOFF_MS = 90 * 24 * 60 * 60 * 1000;

function now(): string {
  return new Date().toISOString();
}

export function useTasks() {
  const { session } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string } | null>(null);

  const loadFromDb = useCallback(async () => {
    if (!session?.user.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const db = await getDb();
    const cutoff = new Date(Date.now() - COMPLETED_CUTOFF_MS).toISOString();
    const rows = await db.getAllAsync<Task>(
      `SELECT * FROM tasks
       WHERE user_id = ?
         AND (status != 'completed' OR completed_at >= ?)
       ORDER BY created_at DESC`,
      [session.user.id, cutoff]
    );
    setTasks(rows);
    setLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    loadFromDb();
  }, [loadFromDb]);

  const addTask = useCallback(
    async (taskData: Omit<TaskInsert, 'user_id'>) => {
      if (!session?.user.id) return { data: null, error: 'No user' };
      const db = await getDb();
      const task: Task = {
        id: crypto.randomUUID(),
        user_id: session.user.id,
        actual_seconds: 0,
        started_at: null,
        completed_at: null,
        completion_notes: null,
        description: null,
        project_id: null,
        due_date: null,
        category: null,
        priority: null,
        recurrence_interval: null,
        subtask_count: 0,
        subtask_completed_count: 0,
        ...taskData,
        created_at: now(),
        updated_at: now(),
      } as Task;

      await db.runAsync(
        `INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)`,
        [
          task.id, task.user_id, task.name, task.status,
          task.priority, task.category, task.estimated_minutes,
          task.actual_seconds, task.started_at, task.completed_at,
          task.due_date, task.description, task.project_id,
          task.completion_notes, task.recurrence_interval,
          task.subtask_count, task.subtask_completed_count,
          task.created_at, task.updated_at,
        ]
      );
      setTasks((prev) => [task, ...prev]);
      return { data: task, error: null };
    },
    [session?.user.id]
  );

  const updateTask = useCallback(async (id: string, updates: Partial<Task>) => {
    const db = await getDb();
    const ts = now();
    const fields = { ...updates, updated_at: ts };
    const keys = Object.keys(fields);
    const setClauses = keys.map((k) => `${k} = ?`).join(', ');
    const values = [...Object.values(fields), 0, id]; // synced = 0
    await db.runAsync(
      `UPDATE tasks SET ${setClauses}, synced = ? WHERE id = ?`,
      values
    );
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...fields } : t))
    );
    return { data: null, error: null };
  }, []);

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
      setTasks((prev) => prev.filter((t) => t.id !== id));
      return { error: null };
    },
    []
  );

  const startTask = useCallback(
    async (id: string) => {
      const db = await getDb();
      const ts = now();
      await db.runAsync(
        `UPDATE tasks SET status = ?, started_at = ?, updated_at = ?, synced = 0 WHERE id = ?`,
        [TASK_STATUS.RUNNING, ts, ts, id]
      );
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, status: TASK_STATUS.RUNNING, started_at: ts, updated_at: ts } : t
        )
      );
      const data = tasks.find((t) => t.id === id) ?? null;
      return { data, error: null };
    },
    [tasks]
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
      const updated = { ...task, status: TASK_STATUS.PAUSED, started_at: null, actual_seconds: totalSeconds, updated_at: ts };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { data: updated, error: null };
    },
    [tasks]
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
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));

      // Spawn recurrence
      const recurrence = task.recurrence_interval as RecurrenceInterval | null;
      if (recurrence) {
        let nextDueDate: string | null = null;
        if (task.due_date) {
          const [y, m, day] = task.due_date.split('-').map(Number);
          const d = new Date(Date.UTC(y, m - 1, day));
          if (recurrence === 'daily') d.setUTCDate(d.getUTCDate() + 1);
          else if (recurrence === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
          else if (recurrence === 'monthly') {
            const origDay = d.getUTCDate();
            d.setUTCMonth(d.getUTCMonth() + 1);
            const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
            d.setUTCDate(Math.min(origDay, lastDay));
          }
          nextDueDate = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
        }
        await addTask({
          name: task.name,
          description: task.description,
          priority: task.priority,
          estimated_minutes: task.estimated_minutes,
          project_id: task.project_id,
          status: TASK_STATUS.PENDING,
          recurrence_interval: recurrence,
          due_date: nextDueDate,
        });
      }

      return { data: updated, error: null };
    },
    [tasks, addTask]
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
      const updated = { ...task, status: TASK_STATUS.PAUSED, completed_at: null, completion_notes: null, updated_at: ts };
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return { data: updated, error: null };
    },
    [tasks]
  );

  const getTask = useCallback(
    async (id: string) => {
      const db = await getDb();
      const row = await db.getFirstAsync<Task>(`SELECT * FROM tasks WHERE id = ?`, [id]);
      return { data: row ?? undefined };
    },
    []
  );

  const ensureTaskLoaded = useCallback(
    async (id: string, task?: Task | null) => {
      if (!session?.user.id) return;
      setTasks((prev) => {
        if (prev.some((t) => t.id === id)) return prev;
        if (task) return [task, ...prev];
        return prev;
      });
      if (!task) {
        const { data } = await getTask(id);
        if (data) setTasks((prev) => (prev.some((t) => t.id === id) ? prev : [data, ...prev]));
      }
    },
    [session?.user.id, getTask]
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
  };
}
```

**Step 2: Typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add mobile/hooks/useTasks.ts
git commit -m "feat: add local-first useTasks hook backed by SQLite"
```

---

## Task 6: Sync service

Handles push/pull/merge between local SQLite and Supabase.

**Files:**
- Create: `mobile/services/syncService.ts`

**Step 1: Create `mobile/services/syncService.ts`**

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { getDb } from '@/lib/db';
import { mergeTasks } from './syncMerge';
import type { Task } from '@/lib/supabase';

const LAST_SYNCED_KEY = 'tasks_last_synced_at';

export async function syncTasks(userId: string): Promise<void> {
  const db = await getDb();

  // 1. PUSH — upsert all unsynced local rows
  const unsynced = await db.getAllAsync<Task & { synced: number }>(
    `SELECT * FROM tasks WHERE user_id = ? AND synced = 0`,
    [userId]
  );

  if (unsynced.length > 0) {
    const rows = unsynced.map(({ synced: _synced, ...task }) => task);
    const { error } = await supabase.from('tasks').upsert(rows, { onConflict: 'id' });
    if (!error) {
      await db.runAsync(
        `UPDATE tasks SET synced = 1 WHERE user_id = ? AND synced = 0`,
        [userId]
      );
    }
  }

  // 2. PULL — fetch remote changes since last sync
  const lastSyncedAt = await AsyncStorage.getItem(LAST_SYNCED_KEY);
  const query = supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId);

  if (lastSyncedAt) {
    query.gt('updated_at', lastSyncedAt);
  }

  const { data: remoteRows, error: pullError } = await query;
  if (pullError || !remoteRows) return;

  // 3. MERGE
  const localRows = await db.getAllAsync<Task & { synced: number }>(
    `SELECT * FROM tasks WHERE user_id = ?`,
    [userId]
  );
  const { toUpsertLocally } = mergeTasks(localRows, remoteRows);

  for (const task of toUpsertLocally) {
    const { synced: _synced, ...fields } = task;
    const keys = Object.keys(fields);
    const setClauses = keys.map((k) => `${k} = ?`).join(', ');
    await db.runAsync(
      `INSERT OR REPLACE INTO tasks (${keys.join(', ')}, synced) VALUES (${keys.map(() => '?').join(', ')}, 1)
       ON CONFLICT(id) DO UPDATE SET ${setClauses}, synced = 1`,
      [...Object.values(fields), ...Object.values(fields)]
    );
  }

  // 4. SAVE last_synced_at
  await AsyncStorage.setItem(LAST_SYNCED_KEY, new Date().toISOString());
}

/**
 * First-launch bootstrap: pull all tasks and populate local DB.
 * Only runs once (when last_synced_at is not set).
 */
export async function bootstrapLocalDb(userId: string): Promise<void> {
  const lastSyncedAt = await AsyncStorage.getItem(LAST_SYNCED_KEY);
  if (lastSyncedAt) return; // already bootstrapped

  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', userId);

  if (error || !data) return;

  const db = await getDb();
  for (const task of data) {
    const keys = Object.keys(task);
    await db.runAsync(
      `INSERT OR REPLACE INTO tasks (${keys.join(', ')}, synced) VALUES (${keys.map(() => '?').join(', ')}, 1)`,
      Object.values(task)
    );
  }

  await AsyncStorage.setItem(LAST_SYNCED_KEY, new Date().toISOString());
}
```

**Step 2: Typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add mobile/services/syncService.ts
git commit -m "feat: add sync service for push/pull/merge with Supabase"
```

---

## Task 7: useSyncStatus hook + sync triggers

Wires bootstrap, reconnect detection, foreground detection, and interval into a single hook.

**Files:**
- Create: `mobile/hooks/useSyncStatus.ts`

**Step 1: Create `mobile/hooks/useSyncStatus.ts`**

```ts
import { useAuth } from '@/contexts/AuthContext';
import { bootstrapLocalDb, syncTasks } from '@/services/syncService';
import { useNetworkState } from '@/hooks/useNetworkState';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

const SYNC_INTERVAL_MS = 30_000;

export function useSyncStatus() {
  const { session } = useAuth();
  const { isConnected } = useNetworkState();
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isSyncing = useRef(false);

  const sync = useCallback(async () => {
    if (!session?.user.id || isSyncing.current || !isConnected) return;
    isSyncing.current = true;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncTasks(session.user.id);
      setLastSyncedAt(new Date());
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      isSyncing.current = false;
      setSyncing(false);
    }
  }, [session?.user.id, isConnected]);

  // Bootstrap on first load when session + network are available
  useEffect(() => {
    if (!session?.user.id || !isConnected) return;
    bootstrapLocalDb(session.user.id).then(() => sync());
  }, [session?.user.id]); // intentionally only runs on session change

  // Sync when network reconnects
  const prevConnected = useRef<boolean | null>(null);
  useEffect(() => {
    if (isConnected === true && prevConnected.current === false) {
      sync();
    }
    prevConnected.current = isConnected;
  }, [isConnected, sync]);

  // Sync when app comes to foreground
  useEffect(() => {
    const handler = (state: AppStateStatus) => {
      if (state === 'active') sync();
    };
    const sub = AppState.addEventListener('change', handler);
    return () => sub.remove();
  }, [sync]);

  // Sync on 30s interval while online
  useEffect(() => {
    if (!isConnected) return;
    const id = setInterval(sync, SYNC_INTERVAL_MS);
    return () => clearInterval(id);
  }, [isConnected, sync]);

  return { syncing, lastSyncedAt, syncError };
}
```

**Step 2: Typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 3: Commit**

```bash
git add mobile/hooks/useSyncStatus.ts
git commit -m "feat: add useSyncStatus hook with sync triggers"
```

---

## Task 8: Wire everything up

Switch `TasksContext` to the local hook and initialize sync from `_layout.tsx`.

**Files:**
- Modify: `mobile/contexts/TasksContext.tsx`
- Modify: `mobile/app/_layout.tsx`

**Step 1: Read both files before editing**

Read `mobile/contexts/TasksContext.tsx` and `mobile/app/_layout.tsx`.

**Step 2: Update `TasksContext.tsx`**

Change the import from:
```ts
import { useTasks } from '@shared/hooks/useTasks';
```
to:
```ts
import { useTasks } from '@/hooks/useTasks';
```

**Step 3: Add `useSyncStatus` to `RootLayoutNav` in `_layout.tsx`**

Add import:
```ts
import { useSyncStatus } from '@/hooks/useSyncStatus';
```

Add inside `RootLayoutNav` function body (after the existing hooks):
```ts
useSyncStatus();
```

This is enough for v1 — no sync indicator in the UI yet.

**Step 4: Typecheck**

```bash
npm run mobile:typecheck
```
Expected: no errors

**Step 5: Run all tests**

```bash
npm run test:mobile
npx vitest run tests/unit/mobile/
```
Expected: all pass

**Step 6: Commit**

```bash
git add mobile/contexts/TasksContext.tsx mobile/app/_layout.tsx
git commit -m "feat: wire offline-first useTasks and sync into app"
```

---

## Task 9: Final verification + PR

**Step 1: Full typecheck and lint**

```bash
npm run mobile:typecheck && npm run mobile:lint
```
Expected: no errors

**Step 2: Run all tests**

```bash
npx vitest run tests/unit/mobile/
```
Expected: all pass

**Step 3: Manual smoke test checklist**

- [ ] Cold start with network — tasks load, sync runs in background
- [ ] Cold start without network — tasks load from local SQLite, no redirect to sign-in
- [ ] Add task offline — appears instantly, syncs when back online
- [ ] Start/pause/complete task offline — state updates locally, syncs when back online
- [ ] Delete task offline — shows "Failed to delete task — Network connection required"
- [ ] Delete task online — removes from local + Supabase
- [ ] Edit task on web, reconnect mobile — mobile pulls web change on next sync

**Step 4: Push and open PR**

```bash
git push
gh pr create \
  --title "feat: offline-first task storage with SQLite sync" \
  --body "Implements local SQLite task storage on mobile with background sync to Supabase. Tasks work fully offline (add, start, pause, complete). Deletes require network. Web unchanged."
```
