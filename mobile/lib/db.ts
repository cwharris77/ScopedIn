import * as SQLite from 'expo-sqlite';

let _db: SQLite.SQLiteDatabase | null = null;
let _dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db;
  if (!_dbPromise) {
    _dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('scopedin.db');
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          name TEXT NOT NULL,
          status TEXT NOT NULL,
          priority INTEGER,
          estimated_minutes INTEGER,
          actual_seconds INTEGER DEFAULT 0,
          started_at TEXT,
          completed_at TEXT,
          due_date TEXT,
          description TEXT,
          project_id TEXT,
          completion_notes TEXT,
          recurrence_interval TEXT,
          recurrence_pattern TEXT,
          subtask_count INTEGER DEFAULT 0,
          subtask_completed_count INTEGER DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          synced INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks (user_id);
        CREATE INDEX IF NOT EXISTS idx_tasks_synced ON tasks (synced);
      `);
      // Migration: drop deprecated category column from existing installs
      const col = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) as count FROM pragma_table_info('tasks') WHERE name = 'category'`
      );
      if (col?.count) {
        await db.execAsync(`ALTER TABLE tasks DROP COLUMN category`);
      }
      // Migration: add recurrence_pattern column for advanced recurrence (Pro)
      const patternCol = await db.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) as count FROM pragma_table_info('tasks') WHERE name = 'recurrence_pattern'`
      );
      if (!patternCol?.count) {
        await db.execAsync(`ALTER TABLE tasks ADD COLUMN recurrence_pattern TEXT`);
      }
      _db = db;
      return db;
    })();
  }
  return _dbPromise;
}
