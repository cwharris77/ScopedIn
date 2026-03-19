# Design: CSV / JSON Data Export

**Date:** 2026-03-18
**Feature:** Pro-gated export of task data as CSV or JSON
**Platforms:** Web (Next.js) + Mobile (Expo/React Native)

---

## Summary

Allow pro users to export their full task history as a CSV or JSON file. The export is enriched with resolved project names and tag lists, filtered by a custom date range. Two separate buttons trigger each format. Web delivers a browser download; mobile opens the native share sheet.

---

## Architecture

```
shared/utils/exportTasks.ts            ← formatAsCsv(), formatAsJson() — pure functions
shared/hooks/useTaskExport.ts          ← Supabase fetch: tasks + project name + tags, date range
web/components/ExportTasksPanel.tsx    ← date picker + CSV/JSON buttons → browser download
mobile/components/ExportTasksPanel.tsx ← date picker + CSV/JSON buttons → share sheet
```

No new Supabase tables or migrations needed. Uses existing `tasks`, `projects`, `task_tags`, and `tags` tables.

---

## Data Query

Supabase JS:

```ts
supabase
  .from('tasks')
  .select('*, projects(name), task_tags(tags(name))')
  .eq('user_id', userId)
  .gte('created_at', startDate)
  .lte('created_at', endDate)
  .order('created_at', { ascending: false })
```

Returns tasks enriched with `projects: { name }` and `task_tags: [{ tags: { name } }]`.

---

## Shared Utility (`shared/utils/exportTasks.ts`)

### EnrichedTask type

```ts
type EnrichedTask = Task & {
  projects: { name: string } | null;
  task_tags: { tags: { name: string } | null }[];
};
```

### CSV columns (in order)

`id, name, description, status, priority, estimated_minutes, actual_seconds, due_date, started_at, completed_at, completion_notes, project, tags, recurrence_interval, created_at`

- `project` — resolved from `projects.name`, empty string if none
- `tags` — comma-separated tag names from `task_tags[].tags.name`
- All date fields formatted as ISO strings

### Functions

```ts
export function formatTasksAsCsv(tasks: EnrichedTask[]): string
export function formatTasksAsJson(tasks: EnrichedTask[]): string
```

Both are pure functions — no side effects, fully testable.

---

## Shared Hook (`shared/hooks/useTaskExport.ts`)

```ts
type UseTaskExportOptions = {
  userId: string | undefined;
  startDate: string; // ISO date string YYYY-MM-DD
  endDate: string;
};

type UseTaskExportResult = {
  exportData: (format: 'csv' | 'json') => Promise<string>;
  loading: boolean;
  error: string | null;
};
```

- Fetches on demand (not on mount) — called when user clicks export
- Returns `exportData(format)` which fetches and formats in one step
- `loading` and `error` surface fetch state

---

## Web Component (`web/components/ExportTasksPanel.tsx`)

**Props:** none (reads `tier` from `useProfile`, `userId` from `useAuth`)

**Layout:**
```
[ Export Your Data ]
Start date: [____]   End date: [____]
[ Export CSV ]  [ Export JSON ]
```

- Default date range: last 30 days
- Dates use `<input type="date">` — already used in the project for due dates
- On button click: fetch → format → `URL.createObjectURL(new Blob([...]))` → trigger anchor click → revoke URL
- While loading: buttons show spinner, disabled
- Pro gate: if `tier !== 'pro'`, show locked state with "Upgrade to Pro" link instead

**Placement:**
- `web/components/SettingsContent.tsx` — new "Export" section after the existing sections
- Analytics page — below the charts

---

## Mobile Component (`mobile/components/ExportTasksPanel.tsx`)

Same UX as web, adapted for React Native:

- Date inputs use `@react-native-community/datetimepicker` (already installed)
- On button click: fetch → format → `FileSystem.writeAsStringAsync(tempPath, content)` → `Sharing.shareAsync(tempPath)`
- Temp file written to `FileSystem.cacheDirectory` with filename `scopedin-export-YYYY-MM-DD.csv` / `.json`
- Pro gate: same locked state pattern as web

**Placement:**
- Settings tab — new Export section
- Analytics screen — below analytics content

---

## Pro Gating

Both components check `tier === 'pro'` (from `useProfile` on web, from `AuthContext`/`useProfile` on mobile). Free users see:

```
[ 🔒 Export Your Data ]
Export is a Pro feature.
[ Upgrade to Pro → ]
```

No date picker or export buttons rendered for free users.

---

## Testing

- `shared/utils/exportTasks.ts` — unit test CSV formatting (header row, value escaping, tag join, empty fields), JSON formatting
- `shared/hooks/useTaskExport.ts` — mock Supabase, assert correct query params for date range, assert `exportData` returns formatted string
- Target ≥85% coverage on both shared files

---

## Out of Scope

- Server-side export (not needed — client-side is sufficient for expected data volumes)
- Email delivery of export
- Filtering by status, project, or tag (date range only)
- Scheduled/automatic exports
