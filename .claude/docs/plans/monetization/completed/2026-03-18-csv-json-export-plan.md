# CSV / JSON Data Export — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a pro-gated CSV/JSON export to the settings and analytics pages on web and mobile, with a custom date range picker and paginated Supabase fetch.

**Architecture:** Shared pure utilities handle formatting; a shared parameterized async function handles paginated data fetch (no hook). `EnrichedTask` type lives in `fetchTasksForExport.ts` (the file that owns the shape transformation). Both `ExportTasksPanel` components call `useProfile()` internally to gate on `getTierLimits(tier).canExport`. Web delivers a browser download; mobile uses `expo-file-system` + `expo-sharing`.

**Tech Stack:** Next.js 16 App Router, Expo SDK 55 / React Native, Supabase JS, expo-file-system, expo-sharing, @react-native-community/datetimepicker (already installed), Vitest (shared/web tests), Jest (mobile tests)

**Design spec:** `.claude/docs/plans/monetization/completed/2026-03-18-csv-json-export-design.md`

---

## File Map

| File | Status | Responsibility |
|------|--------|---------------|
| `shared/utils/fetchTasksForExport.ts` | CREATE | `EnrichedTask` type + paginated Supabase fetch |
| `shared/utils/exportTasks.ts` | CREATE | `formatAsCsv()`, `formatAsJson()` (imports `EnrichedTask` from fetchTasksForExport) |
| `tests/unit/shared/utils/fetchTasksForExport.test.ts` | CREATE | Unit tests for paginated fetch + shape flattening |
| `tests/unit/shared/utils/exportTasks.test.ts` | CREATE | Unit tests for formatting functions |
| `web/components/ExportTasksPanel.tsx` | CREATE | Date picker + CSV/JSON buttons → browser download; calls `useProfile()` internally |
| `web/components/SettingsContent.tsx` | MODIFY | Add `<ExportTasksPanel />` section |
| `web/components/AnalyticsContent.tsx` | MODIFY | Add `<ExportTasksPanel />` after `<CollapsibleAllTimeStats />` |
| `mobile/components/ExportTasksPanel.tsx` | CREATE | Date picker + CSV/JSON buttons → share sheet; calls `useProfile()` internally |
| `mobile/app/(tabs)/settings.tsx` | MODIFY | Add `<ExportTasksPanel />` section |
| `mobile/app/(tabs)/analytics.tsx` | MODIFY | Add `<ExportTasksPanel />` above `<CollapsibleAllTimeStats />` |
| `web/components/WebPaywall.tsx` | MODIFY | Remove `(coming soon)` from CSV/JSON export entry (line 15) |
| `mobile/components/PaywallScreen.tsx` | VERIFY ONLY | Already has no `(coming soon)` on export — confirm and leave unchanged |

---

## Task 1: Install mobile dependencies

**Files:**
- Modify: `mobile/package.json` (via expo install)

- [ ] **Step 1: Install expo-file-system and expo-sharing**

Must run from inside `mobile/` — not the repo root:

```bash
cd /Users/cwharris/Documents/GitHubProjects/ScopedIn/mobile && npx expo install expo-file-system expo-sharing
```

Expected: packages added to `mobile/package.json` with Expo-compatible versions.

- [ ] **Step 2: Verify types resolve**

```bash
cd .. && npm run mobile:typecheck
```

Expected: no new type errors. If there are errors about missing type declarations for the new packages, they are from the packages themselves (not your code) and can be ignored.

- [ ] **Step 3: Commit**

```bash
git add mobile/package.json package-lock.json
git commit -m "chore(mobile): install expo-file-system and expo-sharing for export"
```

---

## Task 2: `fetchTasksForExport` — paginated fetch + `EnrichedTask` type (TDD)

**Files:**
- Create: `shared/utils/fetchTasksForExport.ts`
- Create: `tests/unit/shared/utils/fetchTasksForExport.test.ts`

### Context

Follows the same pattern as `shared/utils/fetchCompletedTasksInRange.ts` — a plain async function that accepts a Supabase client and options, returns data. `EnrichedTask` is defined here because this file owns the shape transformation from raw join response to flat type.

**Exact Supabase select string:** `'*, projects(name), task_tags(tags(name))'`

The raw join response has:
- `projects: { name: string } | null`
- `task_tags: { tags: { name: string } | null }[]`

This function flattens to `EnrichedTask` with `project: string | null` and `tags: string[]`.

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/shared/utils/fetchTasksForExport.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { fetchTasksForExport } from '@shared/utils/fetchTasksForExport';

function makeSupabase(pages: unknown[][]) {
  let callCount = 0;
  const rangeImpl = vi.fn(() => {
    const data = pages[callCount] ?? [];
    callCount++;
    return Promise.resolve({ data, error: null });
  });
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          gte: () => ({
            lte: () => ({
              order: () => ({
                range: rangeImpl,
              }),
            }),
          }),
        }),
      }),
    }),
    _rangeImpl: rangeImpl,
  };
}

const BASE_RAW = {
  id: 't1', name: 'Task A', status: 'completed', priority: 1,
  estimated_minutes: 30, actual_seconds: 1800, due_date: null,
  started_at: null, completed_at: '2026-03-01T10:00:00Z',
  completion_notes: null, description: null, recurrence_interval: null,
  created_at: '2026-02-01T00:00:00Z', updated_at: '2026-03-01T10:00:00Z',
  user_id: 'u1', subtask_count: 0, subtask_completed_count: 0,
};

describe('fetchTasksForExport', () => {
  it('returns empty array when query returns no rows', async () => {
    const supabase = makeSupabase([[]]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toEqual([]);
  });

  it('flattens project name and tags from join response', async () => {
    const raw = {
      ...BASE_RAW,
      projects: { name: 'Work' },
      task_tags: [{ tags: { name: 'urgent' } }, { tags: { name: 'client' } }],
    };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(1);
    expect(result[0].project).toBe('Work');
    expect(result[0].tags).toEqual(['urgent', 'client']);
  });

  it('handles null project and empty tags', async () => {
    const raw = { ...BASE_RAW, projects: null, task_tags: [] };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result[0].project).toBeNull();
    expect(result[0].tags).toEqual([]);
  });

  it('filters out null tag entries from task_tags', async () => {
    const raw = {
      ...BASE_RAW,
      projects: null,
      task_tags: [{ tags: { name: 'real' } }, { tags: null }],
    };
    const supabase = makeSupabase([[raw], []]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result[0].tags).toEqual(['real']);
  });

  it('paginates: fetches second page when first page is full (1000 rows)', async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      ...BASE_RAW, id: `t${i}`, projects: null, task_tags: [],
    }));
    const page2 = Array.from({ length: 5 }, (_, i) => ({
      ...BASE_RAW, id: `t${1000 + i}`, projects: null, task_tags: [],
    }));
    const supabase = makeSupabase([page1, page2]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(1005);
    expect(supabase._rangeImpl).toHaveBeenCalledTimes(2);
  });

  it('stops after partial page without extra fetch', async () => {
    const page1 = Array.from({ length: 3 }, (_, i) => ({
      ...BASE_RAW, id: `t${i}`, projects: null, task_tags: [],
    }));
    const supabase = makeSupabase([page1]);
    const result = await fetchTasksForExport(supabase as any, {
      userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18',
    });
    expect(result).toHaveLength(3);
    expect(supabase._rangeImpl).toHaveBeenCalledTimes(1);
  });

  it('throws on Supabase error', async () => {
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            gte: () => ({
              lte: () => ({
                order: () => ({
                  range: () => Promise.resolve({ data: null, error: new Error('DB error') }),
                }),
              }),
            }),
          }),
        }),
      }),
    };
    await expect(
      fetchTasksForExport(supabase as any, { userId: 'u1', startDate: '2026-01-01', endDate: '2026-03-18' })
    ).rejects.toThrow('DB error');
  });
});
```

- [ ] **Step 2: Run to confirm it fails**

```bash
npm run test:shared -- fetchTasksForExport
```

Expected: FAIL — cannot find module `@shared/utils/fetchTasksForExport`.

- [ ] **Step 3: Implement `fetchTasksForExport.ts`**

Create `shared/utils/fetchTasksForExport.ts`:

```ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Task } from '@shared/types/task';

export type EnrichedTask = Omit<Task, 'project_id'> & {
  project: string | null;
  tags: string[];
};

interface RawTaskJoin {
  projects: { name: string } | null;
  task_tags: { tags: { name: string } | null }[];
  [key: string]: unknown;
}

const PAGE_SIZE = 1000;

export async function fetchTasksForExport(
  supabase: SupabaseClient,
  options: { userId: string; startDate: string; endDate: string }
): Promise<EnrichedTask[]> {
  const { userId, startDate, endDate } = options;
  const all: EnrichedTask[] = [];
  let offset = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data, error } = await supabase
      .from('tasks')
      .select('*, projects(name), task_tags(tags(name))')
      .eq('user_id', userId)
      .gte('created_at', startDate)
      .lte('created_at', endDate)
      .order('created_at', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw error;
    if (!data?.length) break;

    const enriched = (data as unknown as RawTaskJoin[]).map((raw) => {
      const { projects, task_tags, project_id: _pid, ...rest } = raw as any;
      return {
        ...rest,
        project: projects?.name ?? null,
        tags: (task_tags ?? [])
          .map((tt: { tags: { name: string } | null }) => tt.tags?.name)
          .filter((n: string | undefined): n is string => typeof n === 'string'),
      } as EnrichedTask;
    });

    all.push(...enriched);
    if (data.length < PAGE_SIZE) break;

    offset += PAGE_SIZE;
  }

  return all;
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm run test:shared -- fetchTasksForExport
```

Expected: all 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/utils/fetchTasksForExport.ts tests/unit/shared/utils/fetchTasksForExport.test.ts
git commit -m "feat: add fetchTasksForExport utility with EnrichedTask type and pagination"
```

---

## Task 3: `exportTasks` — formatting utilities (TDD)

**Files:**
- Create: `shared/utils/exportTasks.ts`
- Create: `tests/unit/shared/utils/exportTasks.test.ts`

### Context

Pure functions only. Imports `EnrichedTask` from `./fetchTasksForExport` (already created in Task 2).

`formatAsCsv` must:
- Output a header row even for empty input
- Escape values containing commas, double quotes, or newlines (wrap in `"`, double any internal `"`)
- Join tags array with `,` before escaping the combined string

- [ ] **Step 1: Write the failing tests**

Create `tests/unit/shared/utils/exportTasks.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import type { EnrichedTask } from '@shared/utils/fetchTasksForExport';

function makeTask(overrides: Partial<EnrichedTask> = {}): EnrichedTask {
  return {
    id: 'task-1', name: 'Test task', description: null, status: 'completed',
    priority: 2, estimated_minutes: 30, actual_seconds: 1800, due_date: null,
    started_at: '2026-03-01T09:00:00Z', completed_at: '2026-03-01T09:30:00Z',
    completion_notes: null, project: 'Work', tags: ['urgent', 'client'],
    recurrence_interval: null, created_at: '2026-02-01T00:00:00Z',
    updated_at: '2026-03-01T09:30:00Z', user_id: 'u1',
    subtask_count: 0, subtask_completed_count: 0,
    ...overrides,
  };
}

describe('formatTasksAsCsv', () => {
  it('returns header row only for empty array', () => {
    const result = formatTasksAsCsv([]);
    const lines = result.split('\n');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('id');
    expect(lines[0]).toContain('name');
    expect(lines[0]).toContain('tags');
    expect(lines[0]).toContain('project');
  });

  it('writes one data row per task', () => {
    const result = formatTasksAsCsv([makeTask(), makeTask({ id: 'task-2', name: 'Second' })]);
    const lines = result.split('\n');
    expect(lines).toHaveLength(3); // header + 2 rows
  });

  it('joins tags with comma inside a quoted cell', () => {
    const result = formatTasksAsCsv([makeTask({ tags: ['work', 'urgent'] })]);
    expect(result).toContain('"work,urgent"');
  });

  it('handles empty tags array without quoting', () => {
    const result = formatTasksAsCsv([makeTask({ tags: [] })]);
    const lines = result.split('\n');
    expect(lines).toHaveLength(2); // header + 1 row, no crash
  });

  it('wraps values containing commas in double quotes', () => {
    const result = formatTasksAsCsv([makeTask({ name: 'Task, with comma' })]);
    expect(result).toContain('"Task, with comma"');
  });

  it('escapes existing double quotes by doubling them', () => {
    const result = formatTasksAsCsv([makeTask({ name: 'Task "quoted"' })]);
    expect(result).toContain('"Task ""quoted"""');
  });

  it('renders null fields as empty string without crashing', () => {
    const result = formatTasksAsCsv([makeTask({ description: null, project: null, due_date: null })]);
    const lines = result.split('\n');
    expect(lines).toHaveLength(2);
  });

  it('columns are in the expected order (id first, created_at last)', () => {
    const header = formatTasksAsCsv([]).split('\n')[0];
    const cols = header.split(',');
    expect(cols[0]).toBe('id');
    expect(cols[cols.length - 1]).toBe('created_at');
  });
});

describe('formatTasksAsJson', () => {
  it('returns "[]" for empty array', () => {
    expect(formatTasksAsJson([])).toBe('[]');
  });

  it('returns valid JSON array with correct shape', () => {
    const result = formatTasksAsJson([makeTask()]);
    const parsed = JSON.parse(result);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0].id).toBe('task-1');
    expect(parsed[0].tags).toEqual(['urgent', 'client']);
    expect(parsed[0].project).toBe('Work');
  });

  it('preserves numeric fields without coercion', () => {
    const parsed = JSON.parse(formatTasksAsJson([makeTask()]));
    expect(parsed[0].estimated_minutes).toBe(30);
    expect(parsed[0].actual_seconds).toBe(1800);
  });
});
```

- [ ] **Step 2: Run to confirm it fails**

```bash
npm run test:shared -- exportTasks
```

Expected: FAIL — cannot find module `@shared/utils/exportTasks`.

- [ ] **Step 3: Implement `exportTasks.ts`**

Create `shared/utils/exportTasks.ts`:

```ts
import type { EnrichedTask } from './fetchTasksForExport';

const CSV_HEADERS = [
  'id',
  'name',
  'description',
  'status',
  'priority',
  'estimated_minutes',
  'actual_seconds',
  'due_date',
  'started_at',
  'completed_at',
  'completion_notes',
  'project',
  'tags',
  'recurrence_interval',
  'created_at',
] as const;

function escapeCsvValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatTasksAsCsv(tasks: EnrichedTask[]): string {
  const header = CSV_HEADERS.join(',');
  if (tasks.length === 0) return header;

  const rows = tasks.map((task) =>
    [
      task.id,
      task.name,
      task.description,
      task.status,
      task.priority,
      task.estimated_minutes,
      task.actual_seconds,
      task.due_date,
      task.started_at,
      task.completed_at,
      task.completion_notes,
      task.project,
      task.tags.join(','),
      task.recurrence_interval,
      task.created_at,
    ]
      .map(escapeCsvValue)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function formatTasksAsJson(tasks: EnrichedTask[]): string {
  if (tasks.length === 0) return '[]';
  return JSON.stringify(tasks, null, 2);
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npm run test:shared -- exportTasks
```

Expected: all 11 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add shared/utils/exportTasks.ts tests/unit/shared/utils/exportTasks.test.ts
git commit -m "feat: add formatTasksAsCsv and formatTasksAsJson utilities"
```

---

## Task 4: Web `ExportTasksPanel` component

**Files:**
- Create: `web/components/ExportTasksPanel.tsx`
- Modify: `web/components/SettingsContent.tsx`
- Modify: `web/components/AnalyticsContent.tsx`

### Context

- `ExportTasksPanel` calls `useProfile()` and `useAuth()` internally — no props needed from callers
- `createClient()` from `@/lib/supabase/client` for the Supabase client
- Default date range: last 30 days. Compute as `YYYY-MM-DD` strings on first render via `useState` initializer
- Date validation: if `startDate > endDate` (string comparison works for ISO dates), swap before fetching
- Browser download: `Blob` → `URL.createObjectURL` → programmatic `<a>` click → `URL.revokeObjectURL`
- Both buttons share the same `loading` state — both disable while either export is running
- `SettingsContent.tsx`: add `<ExportTasksPanel />` after the goals section (before the Account section, around line 174)
- `AnalyticsContent.tsx`: add `<ExportTasksPanel />` after `<CollapsibleAllTimeStats />` (line 70)

- [ ] **Step 1: Create `web/components/ExportTasksPanel.tsx`**

```tsx
'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { fetchTasksForExport } from '@shared/utils/fetchTasksForExport';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import { useState } from 'react';
import Link from 'next/link';

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function ExportTasksPanel() {
  const supabase = createClient();
  const { session } = useAuth();
  const { tier } = useProfile();
  const canExport = getTierLimits(tier).canExport;
  const userId = session?.user?.id;

  const [startDate, setStartDate] = useState(() =>
    toDateInputValue(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
  );
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canExport) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-2">Export Your Data</h2>
        <p className="text-sm text-text-secondary mb-4">Export is a Pro feature.</p>
        <Link href="/upgrade" className="text-sm text-primary hover:underline">
          Upgrade to Pro →
        </Link>
      </div>
    );
  }

  async function handleExport(format: 'csv' | 'json') {
    if (!userId) return;
    setError(null);
    setLoading(true);

    const start = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;

    try {
      const tasks = await fetchTasksForExport(supabase, { userId, startDate: start, endDate: end });
      const content = format === 'csv' ? formatTasksAsCsv(tasks) : formatTasksAsJson(tasks);
      const mimeType = format === 'csv' ? 'text/csv' : 'application/json';
      const filename = `scopedin-export-${toDateInputValue(new Date())}.${format}`;

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError('Export failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Export Your Data</h2>
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-text-muted">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg bg-background border border-border px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-text-muted">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg bg-background border border-border px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <div className="flex gap-3">
        <button
          onClick={() => handleExport('csv')}
          disabled={loading}
          className="flex-1 rounded-xl bg-background border border-border px-4 py-2.5 text-sm font-semibold text-white hover:border-primary transition disabled:opacity-50 disabled:cursor-not-allowed">
          {loading ? 'Exporting…' : 'Export CSV'}
        </button>
        <button
          onClick={() => handleExport('json')}
          disabled={loading}
          className="flex-1 rounded-xl bg-background border border-border px-4 py-2.5 text-sm font-semibold text-white hover:border-primary transition disabled:opacity-50 disabled:cursor-not-allowed">
          {loading ? 'Exporting…' : 'Export JSON'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add to `SettingsContent.tsx`**

Add import at the top of `web/components/SettingsContent.tsx`:

```ts
import { ExportTasksPanel } from '@/components/ExportTasksPanel';
```

Insert `<ExportTasksPanel />` before the Account section (the `<div>` containing `<h2>Account</h2>`, which starts around line 175). Place it as a sibling between the Goals card and the Account card:

```tsx
<ExportTasksPanel />
```

- [ ] **Step 3: Add to `AnalyticsContent.tsx`**

Add import at the top of `web/components/AnalyticsContent.tsx`:

```ts
import { ExportTasksPanel } from '@/components/ExportTasksPanel';
```

Add after `<CollapsibleAllTimeStats />` (line 70):

```tsx
<CollapsibleAllTimeStats />
<ExportTasksPanel />
```

- [ ] **Step 4: Typecheck**

```bash
npm run web:typecheck
```

Expected: no errors in files you touched.

- [ ] **Step 5: Commit**

```bash
git add web/components/ExportTasksPanel.tsx web/components/SettingsContent.tsx web/components/AnalyticsContent.tsx
git commit -m "feat(web): add ExportTasksPanel to settings and analytics pages"
```

---

## Task 5: Mobile `ExportTasksPanel` component

**Files:**
- Create: `mobile/components/ExportTasksPanel.tsx`
- Modify: `mobile/app/(tabs)/settings.tsx`
- Modify: `mobile/app/(tabs)/analytics.tsx`

### Context

- `ExportTasksPanel` calls `useProfile()` and `useAuth()` internally — same as web, no props needed
- Supabase client: import `{ supabase }` from `'@/lib/supabase-client'` (matches `analytics.tsx:12`)
- `@react-native-community/datetimepicker` already installed — tapping a date button shows the picker inline (Android) or as a spinner (iOS)
- `expo-file-system`: `FileSystem.writeAsStringAsync(path, content)` then `Sharing.shareAsync(path)`
- Temp files written to `FileSystem.cacheDirectory` — cleaned up after sharing (best-effort)
- `Colors` from `'@/constants/colors'` — use `Colors.background`, `Colors.backgroundSecondary`, `Colors.border`, `Colors.text`, `Colors.textSecondary`, `Colors.textMuted`, `Colors.primary`, `Colors.danger`
- Mobile navigation for upgrade: `useRouter().push('/(screens)/upgrade')`
- `analytics.tsx`: add `<ExportTasksPanel />` before `<CollapsibleAllTimeStats />` (line 385), inside the `<ScrollView>`
- `settings.tsx`: add `<ExportTasksPanel />` inside the `<ScrollView>` after the Goals section

- [ ] **Step 1: Create `mobile/components/ExportTasksPanel.tsx`**

```tsx
import { Colors } from '@/constants/colors';
import { supabase } from '@/lib/supabase-client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { fetchTasksForExport } from '@shared/utils/fetchTasksForExport';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function ExportTasksPanel() {
  const { session } = useAuth();
  const { tier } = useProfile();
  const router = useRouter();
  const canExport = getTierLimits(tier).canExport;
  const userId = session?.user?.id;

  const [startDate, setStartDate] = useState(() => new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const [endDate, setEndDate] = useState(() => new Date());
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canExport) {
    return (
      <View style={styles.card}>
        <Text style={styles.heading}>Export Your Data</Text>
        <Text style={styles.subtext}>Export is a Pro feature.</Text>
        <Pressable
          onPress={() => router.push('/(screens)/upgrade')}
          accessibilityRole="button">
          <Text style={styles.upgradeLink}>Upgrade to Pro →</Text>
        </Pressable>
      </View>
    );
  }

  async function handleExport(format: 'csv' | 'json') {
    if (!userId) return;
    setError(null);
    setLoading(true);

    const start = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;

    try {
      const tasks = await fetchTasksForExport(supabase, {
        userId,
        startDate: toDateStr(start),
        endDate: toDateStr(end),
      });
      const content = format === 'csv' ? formatTasksAsCsv(tasks) : formatTasksAsJson(tasks);
      const filename = `scopedin-export-${toDateStr(new Date())}.${format}`;
      const path = (FileSystem.cacheDirectory ?? '') + filename;

      await FileSystem.writeAsStringAsync(path, content, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      await Sharing.shareAsync(path, {
        mimeType: format === 'csv' ? 'text/csv' : 'application/json',
        dialogTitle: `Export ${format.toUpperCase()}`,
      });
    } catch {
      setError('Export failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Export Your Data</Text>

      <View style={styles.dateRow}>
        <View style={styles.dateGroup}>
          <Text style={styles.dateLabel}>From</Text>
          <Pressable
            onPress={() => setShowStartPicker(true)}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`Start date: ${toDateStr(startDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(startDate)}</Text>
          </Pressable>
        </View>
        <View style={styles.dateGroup}>
          <Text style={styles.dateLabel}>To</Text>
          <Pressable
            onPress={() => setShowEndPicker(true)}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`End date: ${toDateStr(endDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(endDate)}</Text>
          </Pressable>
        </View>
      </View>

      {showStartPicker && (
        <DateTimePicker
          value={startDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_: DateTimePickerEvent, date?: Date) => {
            setShowStartPicker(false);
            if (date) setStartDate(date);
          }}
        />
      )}
      {showEndPicker && (
        <DateTimePicker
          value={endDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_: DateTimePickerEvent, date?: Date) => {
            setShowEndPicker(false);
            if (date) setEndDate(date);
          }}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.buttonRow}>
        <Pressable
          onPress={() => handleExport('csv')}
          disabled={loading}
          style={[styles.button, loading && styles.buttonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Export CSV">
          {loading ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Text style={styles.buttonText}>Export CSV</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => handleExport('json')}
          disabled={loading}
          style={[styles.button, loading && styles.buttonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Export JSON">
          {loading ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Text style={styles.buttonText}>Export JSON</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },
  subtext: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  upgradeLink: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateGroup: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  dateButton: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  dateValue: {
    fontSize: 14,
    color: Colors.text,
  },
  error: {
    fontSize: 12,
    color: Colors.danger,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
});
```

- [ ] **Step 2: Add to `mobile/app/(tabs)/settings.tsx`**

Add import at the top:

```ts
import { ExportTasksPanel } from '@/components/ExportTasksPanel';
```

Find the Goals section in the settings `<ScrollView>`. Add `<ExportTasksPanel />` after the Goals section and before the Sign Out / account section.

- [ ] **Step 3: Add to `mobile/app/(tabs)/analytics.tsx`**

Add import at the top:

```ts
import { ExportTasksPanel } from '@/components/ExportTasksPanel';
```

Add `<ExportTasksPanel />` before `<CollapsibleAllTimeStats />` (line 385), inside the `<ScrollView>`:

```tsx
<ExportTasksPanel />
<CollapsibleAllTimeStats />
```

- [ ] **Step 4: Typecheck**

```bash
npm run mobile:typecheck
```

Fix any type errors in files you touched. Pre-existing errors from third-party packages can be ignored.

- [ ] **Step 5: Commit**

```bash
git add mobile/components/ExportTasksPanel.tsx mobile/app/(tabs)/settings.tsx mobile/app/(tabs)/analytics.tsx
git commit -m "feat(mobile): add ExportTasksPanel to settings and analytics screens"
```

---

## Task 6: Remove "coming soon" from paywall feature lists

**Files:**
- Modify: `web/components/WebPaywall.tsx`
- Verify: `mobile/components/PaywallScreen.tsx` (likely no change needed)

### Context

`WebPaywall.tsx` has 7 features marked `(coming soon)`. Remove it only from the CSV/JSON export line — leave the other six unchanged.

`PaywallScreen.tsx` already lists `'CSV / JSON data export'` without `(coming soon)` — verify this and leave unchanged.

- [ ] **Step 1: Update `WebPaywall.tsx`**

In `web/components/WebPaywall.tsx` line 15, change:

```ts
// Before
'CSV / JSON data export (coming soon)',

// After
'CSV / JSON data export',
```

- [ ] **Step 2: Verify `PaywallScreen.tsx`**

Check `mobile/components/PaywallScreen.tsx:26-34`. If `CSV / JSON data export` already has no `(coming soon)` suffix, leave it unchanged.

- [ ] **Step 3: Commit**

```bash
git add web/components/WebPaywall.tsx
git commit -m "chore: remove coming soon label from CSV/JSON export in web paywall"
```

---

## Task 7: Full test suite, typechecks, code review, PR

- [ ] **Step 1: Run typechecks first**

```bash
npm run web:typecheck && npm run mobile:typecheck
```

Expected: no errors in files you touched.

- [ ] **Step 2: Run full test suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 3: Code review**

Invoke `superpowers:code-reviewer` before creating the PR.

- [ ] **Step 4: Create PR**

Branch: `feat/csv-json-export`
Title: `feat: CSV/JSON data export — pro-gated, date range, web + mobile`

---

## Behavior Summary

| Tier | Settings | Analytics |
|------|----------|-----------|
| Free | Locked state + Upgrade to Pro link | Locked state + Upgrade to Pro link |
| Pro | Date range picker + Export CSV / Export JSON | Date range picker + Export CSV / Export JSON |

Web: browser downloads file. Mobile: native share sheet.
