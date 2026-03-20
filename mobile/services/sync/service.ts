import { mmkv } from '@/lib/storage';
import { supabase } from '@/lib/supabase-client';
import { logger } from '@shared/utils';
import { getDb } from '@/lib/db';
import { mergeTasks } from './merge';
import type { Task } from '@shared/types';

const LAST_SYNCED_KEY = 'tasks_last_synced_at';

const JWT_EXPIRED_CODES = ['PGRST301', 'PGRST303'];

function isJwtExpired(error: { code?: string } | null): boolean {
  return error != null && JWT_EXPIRED_CODES.includes(error.code ?? '');
}

async function withJwtRetry<T>(
  op: () => Promise<{ data?: T; error: { code?: string; message: string } | null }>,
  context: string
): Promise<T | null | undefined> {
  const result = await op();
  if (!result.error) return result.data;
  if (!isJwtExpired(result.error)) {
    throw new Error(`${context}: ${result.error.message}`);
  }
  const { error: refreshErr } = await supabase.auth.refreshSession();
  if (refreshErr) {
    throw new Error(`${context}: JWT expired, refresh failed: ${refreshErr.message}`);
  }
  const retry = await op();
  if (retry.error) {
    throw new Error(`${context}: ${retry.error.message}`);
  }
  return retry.data;
}

export async function syncTasks(userId: string): Promise<void> {
  logger.info('[sync] start');
  const db = await getDb();

  // 1. PUSH — upsert all unsynced local rows
  const unsynced = await db.getAllAsync<Task & { synced: number }>(
    `SELECT * FROM tasks WHERE user_id = ? AND synced = 0`,
    [userId]
  );

  if (unsynced.length > 0) {
    logger.info('[sync] pushing', { count: unsynced.length });
    const rows = unsynced.map(({ synced: _synced, ...task }) => ({
      ...task,
      // SQLite stores recurrence_pattern as a JSON string; Supabase jsonb column needs an object
      recurrence_pattern:
        task.recurrence_pattern != null && typeof task.recurrence_pattern === 'string'
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          ? (JSON.parse(task.recurrence_pattern) as unknown as typeof task.recurrence_pattern)
          : (task.recurrence_pattern ?? null),
    }));
    try {
      await withJwtRetry(
        async () => await supabase.from('tasks').upsert(rows, { onConflict: 'id' }),
        'Push failed'
      );
    } catch (e) {
      logger.error(e instanceof Error ? e : new Error(String(e)), { context: 'sync_push' });
      throw e;
    }
    const ids = unsynced.map((t) => t.id);
    const placeholders = ids.map(() => '?').join(', ');
    await db.runAsync(`UPDATE tasks SET synced = 1 WHERE id IN (${placeholders})`, ids);
    logger.info('[sync] push complete');
  }

  // 2. PULL — fetch remote changes since last sync
  const lastSyncedAt = mmkv.getString(LAST_SYNCED_KEY) ?? null;
  const pullQuery = async () => {
    let query = supabase.from('tasks').select('*').eq('user_id', userId);
    if (lastSyncedAt) query = query.gt('updated_at', lastSyncedAt);
    return await query;
  };

  let remoteRows: Task[] | null | undefined;
  try {
    remoteRows = await withJwtRetry(pullQuery, 'Pull failed');
  } catch (e) {
    logger.error(e instanceof Error ? e : new Error(String(e)), { context: 'sync_pull' });
    throw e;
  }
  if (!remoteRows) return;

  // 3. MERGE
  const localRows = await db.getAllAsync<Task & { synced: number }>(
    `SELECT * FROM tasks WHERE user_id = ?`,
    [userId]
  );
  const { toUpsertLocally } = mergeTasks(localRows, remoteRows);

  for (const task of toUpsertLocally) {
    const { synced: _synced, ...fields } = task;
    const keys = Object.keys(fields);
    const setClauses = keys.map((k) => `${k} = excluded.${k}`).join(', ');
    await db.runAsync(
      `INSERT INTO tasks (${keys.join(', ')}, synced) VALUES (${keys.map(() => '?').join(', ')}, 1)
       ON CONFLICT(id) DO UPDATE SET ${setClauses}, synced = 1`,
      Object.values(fields).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v))
    );
  }

  // 4. SAVE last_synced_at
  mmkv.set(LAST_SYNCED_KEY, new Date().toISOString());
  logger.info('[sync] complete', { merged: toUpsertLocally.length });
}

/**
 * First-launch bootstrap: pull all tasks and populate local DB.
 * Only runs once (when last_synced_at is not set).
 */
export async function bootstrapLocalDb(userId: string): Promise<void> {
  const lastSyncedAt = mmkv.getString(LAST_SYNCED_KEY);
  if (lastSyncedAt) return; // already bootstrapped

  logger.info('[sync] bootstrap start');
  const data = await withJwtRetry(
    async () => await supabase.from('tasks').select('*').eq('user_id', userId),
    'Bootstrap fetch failed'
  );

  if (!data) return;

  const db = await getDb();
  for (const task of data) {
    const keys = Object.keys(task);
    await db.runAsync(
      `INSERT OR REPLACE INTO tasks (${keys.join(', ')}, synced) VALUES (${keys.map(() => '?').join(', ')}, 1)`,
      Object.values(task).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v))
    );
  }

  mmkv.set(LAST_SYNCED_KEY, new Date().toISOString());
  logger.info('[sync] bootstrap complete', { taskCount: data.length });
}
