# Design: CSV / JSON Data Export

**Date:** 2026-03-18
**Feature:** Pro-gated export of task data as CSV or JSON
**Platforms:** Web (Next.js) + Mobile (Expo/React Native)

---

## Summary

Allow pro users to export their full task history as a CSV or JSON file. The export is enriched with resolved project names and tag lists, filtered by a custom date range (on `created_at`). Two separate buttons trigger each format. Web delivers a browser download; mobile opens the native share sheet.

---

## Architecture

```
shared/utils/exportTasks.ts            ← formatAsCsv(), formatAsJson() — pure transform functions
shared/utils/fetchTasksForExport.ts    ← paginated Supabase fetch (accepts client, options)
web/components/ExportTasksPanel.tsx    ← date picker + CSV/JSON buttons → browser download
mobile/components/ExportTasksPanel.tsx ← date picker + CSV/JSON buttons → share sheet
```

No new Supabase tables or migrations needed.

**Note:** The fetch logic is a parameterized async utility (not a hook) — same pattern as `shared/utils/fetchCompletedTasksInRange.ts`. Loading/error state lives in each platform component.

---

## Mobile Dependencies (must install before building)

```bash
cd mobile && npx expo install expo-file-system expo-sharing
```

Neither package is currently in `mobile/package.json`.

---

## Data Query (`shared/utils/fetchTasksForExport.ts`)

Paginated fetch following the `fetchCompletedTasksInRange` pattern — loops with `.range()` until all rows are returned (Supabase default page size is 1000; power users may have more).

```ts
export async function fetchTasksForExport(
  supabase: SupabaseClient,
  options: { userId: string; startDate: string; endDate: string }
): Promise<EnrichedTask[]>
```

Query per page:
```ts
supabase
  .from('tasks')
  .select('*, projects(name), task_tags(tags(name))')
  .eq('user_id', userId)
  .gte('created_at', startDate)     // filter is on created_at (when the task was made)
  .lte('created_at', endDate)
  .order('created_at', { ascending: false })
  .range(offset, offset + PAGE_SIZE - 1)
```

Date field: `created_at` — covers all tasks regardless of status (including in-progress tasks).

---

## EnrichedTask Type

The Supabase join response has a different shape from the base `Task` type. The utility defines:

```ts
type EnrichedTask = Omit<Task, 'project_id'> & {
  project: string | null;   // resolved from projects.name
  tags: string[];            // resolved from task_tags[].tags.name
};
```

`fetchTasksForExport` flattens the raw Supabase join response into this shape before returning. `formatAsCsv` and `formatAsJson` accept `EnrichedTask[]`.

---

## Shared Utilities (`shared/utils/exportTasks.ts`)

### CSV columns (in order)

`id, name, description, status, priority, estimated_minutes, actual_seconds, due_date, started_at, completed_at, completion_notes, project, tags, recurrence_interval, created_at`

- `project` — resolved project name, empty string if none
- `tags` — comma-separated tag names (e.g. `"work,urgent"`)
- Date fields formatted as ISO strings
- CSV values containing commas or quotes are properly escaped

### Functions

```ts
export function formatTasksAsCsv(tasks: EnrichedTask[]): string
export function formatTasksAsJson(tasks: EnrichedTask[]): string
```

**Empty export:** if `tasks` is empty, `formatTasksAsCsv` returns the header row only; `formatTasksAsJson` returns `"[]"`. The download is still triggered — it's a valid empty file.

---

## Pro Gating

Use `getTierLimits(tier).canExport` (from `shared/utils/tierGating.ts`) — not a raw `tier === 'pro'` check. Free users see:

```
[ 🔒 Export Your Data ]
Export is a Pro feature.
[ Upgrade to Pro → ]
```

No date picker or export buttons are rendered for free users.

---

## Web Component (`web/components/ExportTasksPanel.tsx`)

Used on both the settings page and analytics page at launch → lives in `web/components/` (multi-page).

**Props:** none. Reads `tier` from `useProfile`, `userId` from `useAuth`. Manages its own `loading`/`error` state via `useState`.

**Layout:**
```
Export Your Data
From [date input]  To [date input]
[ Export CSV ]  [ Export JSON ]
```

- Default date range: last 30 days
- Dates use `<input type="date">`
- **Validation:** if `startDate > endDate`, swap them silently before fetching. No max range enforced (pagination handles volume).
- On button click: `fetchTasksForExport` → `formatAs*` → `new Blob([content])` → `URL.createObjectURL` → programmatic anchor click → `URL.revokeObjectURL`
- Filename: `scopedin-export-YYYY-MM-DD.csv` / `.json`
- While loading: both buttons disabled with spinner

**Placement:**
- `web/components/SettingsContent.tsx` — new "Export" section
- Analytics page — below the charts

---

## Mobile Component (`mobile/components/ExportTasksPanel.tsx`)

Same logic, adapted for React Native. Manages its own `loading`/`error` state via `useState`.

- Date inputs use `@react-native-community/datetimepicker` (already installed)
- Default date range: last 30 days
- **Validation:** same swap logic as web
- On button click: `fetchTasksForExport` → `formatAs*` → `FileSystem.writeAsStringAsync(FileSystem.cacheDirectory + filename, content)` → `Sharing.shareAsync(path)`
- Temp file cleaned up after sharing (best-effort)

**Placement:**
- Settings tab — new Export section
- Analytics screen — below analytics content

---

## Testing

Target ≥85% coverage on `shared/utils/exportTasks.ts` and `shared/utils/fetchTasksForExport.ts`.

**`exportTasks.ts`:** CSV header row, value escaping (commas, quotes), tag join, empty task array, JSON formatting.

**`fetchTasksForExport.ts`:** Mock Supabase client, assert correct query params (user_id, date range, pagination loop terminates when full page returned, terminates when partial page returned).
