# Offline-First Mobile Architecture

**Date:** 2026-03-08
**Status:** Design approved, pending implementation plan
**Scope:** Mobile only (Android/iOS). Web is unchanged — always online, direct Supabase access.

---

## Problem

The mobile app requires network for all operations. When offline, users see "not signed in" and "no tasks" due to Supabase token refresh failures clearing the session. Users should be able to add, track, complete, and view tasks without a network connection.

---

## Decision

**Option B: expo-sqlite local database.** All reads and writes go to local SQLite on device. Supabase becomes a sync target. Last-write-wins on `updated_at` for conflict resolution.

---

## Architecture

```
User action
    ↓
Local SQLite (instant, always available)
    ↓  when online
Sync Service → Supabase (upsert changed rows)
    ↑  when online
Supabase → Sync Service (pull remote changes from web/other sessions)
```

**Web is unchanged.** Web reads/writes Supabase directly. Mobile syncs web changes in on reconnect.

**Sync triggers:** app foreground, network reconnect, 30-second interval while online.

**Conflict resolution:** `updated_at` last-write-wins. Most recently modified record wins.

---

## Local Schema

Mirrors the Supabase `tasks` table exactly, plus one extra column:

```sql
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

  synced INTEGER NOT NULL DEFAULT 0  -- 0 = pending push to Supabase
);
```

---

## Sync Protocol

**First launch / fresh install:**
1. Pull all tasks for the user from Supabase
2. Populate local SQLite, mark all rows `synced = 1`
3. Store `last_synced_at` timestamp

**Subsequent syncs (foreground / reconnect / 30s interval):**
1. **PUSH** — upsert all local rows where `synced = 0` to Supabase
2. **PULL** — fetch all remote rows where `updated_at > last_synced_at`
3. **MERGE** — for each pulled row:
   - If local row exists and `local.updated_at >= remote.updated_at` → keep local
   - Otherwise → overwrite local with remote, mark `synced = 1`
4. **SAVE** — update `last_synced_at` to current timestamp

**Deletes:** require network connection. Hard delete goes directly to Supabase and removes locally on success. If offline, show toast: "Failed to delete task — Network connection required"

---

## Timer Logic (fully client-side)

Server-side RPCs (`start_task`, `pause_task`, `complete_task`) are removed from mobile. All timer operations are local SQLite writes:

| Operation | Changes |
|-----------|---------|
| Start | `status = 'running'`, `started_at = now`, `updated_at = now`, `synced = 0` |
| Pause | `actual_seconds += floor((now - started_at) / 1000)`, `started_at = null`, `status = 'paused'`, `updated_at = now`, `synced = 0` |
| Complete | Same math as pause + `status = 'completed'`, `completed_at = now`, `updated_at = now`, `synced = 0` |

Multiple tasks can run simultaneously — no auto-pause behavior.

---

## What's Not Supported Offline

- **Deletes** — require network ("Failed to delete task — Network connection required")
- **AI analysis** — requires network by design
- **Auth** — sign-in/sign-up requires network; cached session kept alive offline (handled by `fix/no-network-state`)

---

## Files

### New (mobile)
| File | Purpose |
|------|---------|
| `mobile/lib/db.ts` | SQLite client, schema setup, first-launch migration |
| `mobile/hooks/useTasks.ts` | Local-first hook replacing shared version |
| `mobile/services/syncService.ts` | Push/pull/merge sync logic |
| `mobile/hooks/useSyncStatus.ts` | Exposes `{ syncing, lastSyncedAt, error }` for UI |

### Modified (mobile)
| File | Change |
|------|--------|
| `mobile/contexts/TasksContext.tsx` | Import from `mobile/hooks/useTasks` instead of shared |
| `mobile/app/(tabs)/index.tsx` | Pass delete-offline error handling, optional sync indicator |

### Web (no changes)
Web continues using `shared/hooks/useTasks.tsx` and Supabase directly.

### Removed from mobile
- RPC calls: `start_task`, `pause_task`, `complete_task` (DB functions stay, just not called from mobile)

---

## Out of Scope (v1)

- Tags, projects, task-tags offline sync (tasks only for v1)
- Offline chart data (charts remain online-only)
- Conflict UI (no merge prompts — last-write-wins silently)
- Background sync while app is fully closed
