import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase-client';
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
  const db = await getDb();

  // 1. PUSH — upsert all unsynced local rows
  const unsynced = await db.getAllAsync<Task & { synced: number }>(
    `SELECT * FROM tasks WHERE user_id = ? AND synced = 0`,
    [userId]
  );

  if (unsynced.length > 0) {
    console.log('[sync] pushing', unsynced.length, 'unsynced tasks');
    const rows = unsynced.map(({ synced: _synced, ...task }) => task);
    try {
      await withJwtRetry(
        async () => await supabase.from('tasks').upsert(rows, { onConflict: 'id' }),
        'Push failed'
      );
    } catch (e) {
      console.error('[sync] push failed:', e instanceof Error ? e.message : String(e));
      throw e;
    }
    const ids = unsynced.map((t) => t.id);
    const placeholders = ids.map(() => '?').join(', ');
    await db.runAsync(`UPDATE tasks SET synced = 1 WHERE id IN (${placeholders})`, ids);
    console.log('[sync] push complete');
  }

  // 2. PULL — fetch remote changes since last sync
  const lastSyncedAt = await AsyncStorage.getItem(LAST_SYNCED_KEY);
  const pullQuery = async () => {
    let query = supabase.from('tasks').select('*').eq('user_id', userId);
    if (lastSyncedAt) query = query.gt('updated_at', lastSyncedAt);
    return await query;
  };

  let remoteRows: Task[] | null | undefined;
  try {
    remoteRows = await withJwtRetry(pullQuery, 'Pull failed');
  } catch (e) {
    console.error('[sync] pull failed:', e instanceof Error ? e.message : String(e));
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
      Object.values(fields)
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
      Object.values(task)
    );
  }

  await AsyncStorage.setItem(LAST_SYNCED_KEY, new Date().toISOString());
}
