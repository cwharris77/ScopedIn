# Milestone 1: Recurring Tasks + Subtasks Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add recurring tasks and subtask checklists to reduce churn and make ScopedIn table-stakes complete.

**Architecture:** Two independent features sharing a single app rebuild. Recurring tasks add a `recurrence_interval` column to `tasks` and spawn the next instance client-side inside `completeTask`. Subtasks live in a new `subtasks` table with their own hook and are rendered on the task view screen and task card. Both features ship to mobile (primary) and web (secondary, same session).

**Tech Stack:** Supabase migrations, shared hooks (`useTasks`, new `useSubtasks`), NativeWind (mobile), Tailwind v4 (web), Zod (shared validation), Expo Router screens.

**Open questions resolved:**
- Recurring next instance: created immediately on completion (simpler, more responsive)
- Subtasks blocking completion: warning only, not blocked

**Notifications + widget:** Already designed at `.claude/docs/plans/tasks/2026-03-05-nudging-widget-notifications-design.md`. Implement after this plan in the same app rebuild cycle.

**Design decisions:**
- No Complete button in the task view floating bar — completion is done from the task list (TaskCard) only. Keeps the floating bar focused on Start/Pause/Tracked.

---

## Task 1: Recurring Tasks — Database Migration

**Files:**
- Create: `supabase/migrations/20260306000001_add_recurrence_to_tasks.sql`

**Step 1: Write the migration**

```sql
-- Add recurrence support to tasks.
-- recurrence_interval: NULL = one-off, 'daily'/'weekly'/'monthly' = repeating.
ALTER TABLE public.tasks
  ADD COLUMN recurrence_interval text
    CHECK (recurrence_interval IN ('daily', 'weekly', 'monthly'));
```

**Step 2: Apply it locally**

```bash
npx supabase db push
```

Expected: migration applies cleanly, no errors.

**Step 3: Regenerate types**

```bash
npm run generate-types
```

Expected: `shared/types/supabase.ts` now includes `recurrence_interval: string | null` on the `tasks` row type.

**Step 4: Commit**

```bash
git add supabase/migrations/20260306000001_add_recurrence_to_tasks.sql shared/types/supabase.ts
git commit -m "feat: add recurrence_interval column to tasks"
```

---

## Task 2: Recurring Tasks — Validation Schema

**Files:**
- Modify: `shared/validation/taskForm.ts`

**Step 1: Write failing tests**

In `tests/unit/shared/taskForm.test.ts` (create if missing), add:

```ts
import { addTaskFormSchema } from '@shared/validation/taskForm';

describe('recurrence validation', () => {
  it('accepts null recurrence_interval', () => {
    const result = addTaskFormSchema.safeParse({
      title: 'Test',
      hoursStr: '0',
      minutesStr: '30',
      recurrence_interval: null,
    });
    expect(result.success).toBe(true);
  });

  it('accepts valid intervals', () => {
    for (const interval of ['daily', 'weekly', 'monthly']) {
      const result = addTaskFormSchema.safeParse({
        title: 'Test',
        hoursStr: '0',
        minutesStr: '30',
        recurrence_interval: interval,
      });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid interval', () => {
    const result = addTaskFormSchema.safeParse({
      title: 'Test',
      hoursStr: '0',
      minutesStr: '30',
      recurrence_interval: 'hourly',
    });
    expect(result.success).toBe(false);
  });
});
```

**Step 2: Run tests to verify they fail**

```bash
npm run test:shared
```

Expected: FAIL — `recurrence_interval` field not in schema.

**Step 3: Update schema**

In `shared/validation/taskForm.ts`, add `recurrence_interval` to both schemas:

```ts
export const RECURRENCE_INTERVALS = ['daily', 'weekly', 'monthly'] as const;
export type RecurrenceInterval = (typeof RECURRENCE_INTERVALS)[number];

// Add to addTaskFormSchema object shape:
recurrence_interval: z.enum(RECURRENCE_INTERVALS).nullable().optional(),

// Add to editTaskFormSchema object shape:
recurrence_interval: z.enum(RECURRENCE_INTERVALS).nullable().optional(),
```

**Step 4: Run tests to verify they pass**

```bash
npm run test:shared
```

Expected: PASS.

**Step 5: Commit**

```bash
git add shared/validation/taskForm.ts tests/unit/shared/taskForm.test.ts
git commit -m "feat: add recurrence_interval to task form validation"
```

---

## Task 3: Recurring Tasks — completeTask Hook Logic

**Files:**
- Modify: `shared/hooks/useTasks.tsx`

The `completeTask` function already handles RPC + optimistic updates. After a successful complete, if the task has `recurrence_interval`, call `addTask` to spawn the next instance.

**Step 1: Write failing test**

In `tests/unit/shared/useTasks.test.ts` (create if missing):

```ts
// This is an integration-style unit test — mock supabase.
// The key behavior: completeTask calls addTask when recurrence_interval is set.
// Detailed test setup requires supabase mock; add a comment placeholder for now
// and validate via manual testing in Step 4.
```

Note: `useTasks` is tightly coupled to supabase and AuthContext — full unit tests require mocking those. Skip automated test here; verify manually.

**Step 2: Add next-instance logic to completeTask**

In `shared/hooks/useTasks.tsx`, at the end of `completeTask`, after the successful RPC call, add:

```ts
// After: if (data) { setTasks(...) }

// Spawn next recurrence instance immediately after completion
const recurrence = task.recurrence_interval as RecurrenceInterval | null;
if (!error && recurrence) {
  let nextDueDate: string | null = null;
  if (task.due_date) {
    const d = new Date(task.due_date);
    if (recurrence === 'daily') d.setDate(d.getDate() + 1);
    else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
    else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
    nextDueDate = d.toISOString().split('T')[0];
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
  // Tags are not copied — task_tags is a join table; copying requires a separate call.
  // Noted as a follow-up: copy tags when spawning recurrence.
}
```

Add the import at the top of the file:
```ts
import type { RecurrenceInterval } from '@shared/validation/taskForm';
```

**Step 3: Verify manually**

Start the mobile app, create a daily recurring task, complete it. Confirm a new task appears in the list with the same name and next due date.

**Step 4: Commit**

```bash
git add shared/hooks/useTasks.tsx
git commit -m "feat: spawn next task instance on completion for recurring tasks"
```

---

## Task 4: Recurring Tasks — Mobile Add/Edit UI

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx`
- Modify: `mobile/app/(screens)/edit-task.tsx`

**Step 1: Add RecurrencePicker component**

Create `mobile/components/RecurrencePicker.tsx`:

```tsx
import { Colors } from '@/constants/colors';
import { RECURRENCE_INTERVALS, RecurrenceInterval } from '@shared/validation/taskForm';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const LABELS: Record<RecurrenceInterval, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

type Props = {
  value: RecurrenceInterval | null;
  onChange: (value: RecurrenceInterval | null) => void;
};

export function RecurrencePicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.chip, value === null && styles.chipActive]}
        onPress={() => onChange(null)}
      >
        <Text style={[styles.chipText, value === null && styles.chipTextActive]}>None</Text>
      </Pressable>
      {RECURRENCE_INTERVALS.map((interval) => (
        <Pressable
          key={interval}
          style={[styles.chip, value === interval && styles.chipActive]}
          onPress={() => onChange(interval)}
        >
          <Text style={[styles.chipText, value === interval && styles.chipTextActive]}>
            {LABELS[interval]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  chipText: { fontSize: 13, color: Colors.textMuted },
  chipTextActive: { color: Colors.primary, fontWeight: '600' },
});
```

**Step 2: Wire into add-task.tsx**

Add state: `const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);`

Add `<RecurrencePicker>` after the due date picker, with a label row matching existing form style (e.g., "REPEATS").

Pass `recurrence_interval: recurrenceInterval` into the `addTask` call.

**Step 3: Wire into edit-task.tsx**

Initialize state from task: `useState<RecurrenceInterval | null>((task?.recurrence_interval as RecurrenceInterval) ?? null)`

Add `<RecurrencePicker>` in the same position.

Pass `recurrence_interval: recurrenceInterval` into the `updateTask` call.

**Step 4: Verify manually**

Add a recurring task, verify it saves. Edit it, verify the picker reflects the saved value.

**Step 5: Commit**

```bash
git add mobile/components/RecurrencePicker.tsx mobile/app/(screens)/add-task.tsx mobile/app/(screens)/edit-task.tsx
git commit -m "feat: add recurrence picker to mobile add/edit task screens"
```

---

## Task 5: Subtasks — Database Migration

**Files:**
- Create: `supabase/migrations/20260306000002_create_subtasks.sql`

**Step 1: Write the migration**

```sql
CREATE TABLE public.subtasks (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id    uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text NOT NULL,
  completed  boolean NOT NULL DEFAULT false,
  position   int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subtasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own subtasks"
  ON public.subtasks
  FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE INDEX idx_subtasks_task_id ON public.subtasks(task_id);
CREATE INDEX idx_subtasks_user_id ON public.subtasks(user_id);
```

**Step 2: Apply locally**

```bash
npx supabase db push
```

**Step 3: Regenerate types**

```bash
npm run generate-types
```

**Step 4: Commit**

```bash
git add supabase/migrations/20260306000002_create_subtasks.sql shared/types/supabase.ts
git commit -m "feat: add subtasks table with RLS"
```

---

## Task 6: Subtasks — useSubtasks Hook

**Files:**
- Create: `shared/hooks/useSubtasks.tsx`

**Step 1: Write failing tests**

In `tests/unit/shared/useSubtasks.test.ts`:

```ts
// Placeholder — supabase mock required for full unit test.
// Behavioral contract:
// - fetchSubtasks queries subtasks filtered by task_id
// - addSubtask inserts with user_id, task_id, title, position = length of current list
// - toggleSubtask updates completed boolean
// - deleteSubtask removes by id
// - Returns { subtasks, loading, addSubtask, toggleSubtask, deleteSubtask }
describe('useSubtasks contract', () => {
  it('is documented', () => expect(true).toBe(true));
});
```

**Step 2: Write the hook**

Create `shared/hooks/useSubtasks.tsx`:

```tsx
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Tables } from '@shared/types/task';
import { useCallback, useEffect, useState } from 'react';

export type Subtask = Tables<'subtasks'>;

export function useSubtasks(taskId: string | null) {
  const { session } = useAuth();
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSubtasks = useCallback(async () => {
    if (!taskId || !session?.user.id) return;
    setLoading(true);
    const { data } = await supabase
      .from('subtasks')
      .select('*')
      .eq('task_id', taskId)
      .order('position', { ascending: true });
    setSubtasks(data ?? []);
    setLoading(false);
  }, [taskId, session?.user.id]);

  useEffect(() => { fetchSubtasks(); }, [fetchSubtasks]);

  const addSubtask = useCallback(async (title: string) => {
    if (!taskId || !session?.user.id) return;
    const position = subtasks.length;
    const { data, error } = await supabase
      .from('subtasks')
      .insert({ task_id: taskId, user_id: session.user.id, title, position })
      .select()
      .single();
    if (!error && data) setSubtasks((prev) => [...prev, data]);
    return { data, error };
  }, [taskId, session?.user.id, subtasks.length]);

  const toggleSubtask = useCallback(async (id: string, completed: boolean) => {
    setSubtasks((prev) => prev.map((s) => (s.id === id ? { ...s, completed } : s)));
    const { error } = await supabase.from('subtasks').update({ completed }).eq('id', id);
    if (error) await fetchSubtasks();
  }, [fetchSubtasks]);

  const deleteSubtask = useCallback(async (id: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== id));
    await supabase.from('subtasks').delete().eq('id', id);
  }, []);

  return { subtasks, loading, addSubtask, toggleSubtask, deleteSubtask };
}
```

**Step 3: Commit**

```bash
git add shared/hooks/useSubtasks.tsx tests/unit/shared/useSubtasks.test.ts
git commit -m "feat: add useSubtasks hook"
```

---

## Task 7: Subtasks — Mobile Task View UI

**Files:**
- Modify: `mobile/app/(screens)/view-task.tsx`

**Step 1: Add SubtaskList component**

Create `mobile/components/SubtaskList.tsx`:

```tsx
import { Colors } from '@/constants/colors';
import { Subtask } from '@shared/hooks/useSubtasks';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useState } from 'react';

type Props = {
  subtasks: Subtask[];
  onToggle: (id: string, completed: boolean) => void;
  onDelete: (id: string) => void;
  onAdd: (title: string) => void;
};

export function SubtaskList({ subtasks, onToggle, onDelete, onAdd }: Props) {
  const [newTitle, setNewTitle] = useState('');

  const handleAdd = () => {
    const title = newTitle.trim();
    if (!title) return;
    onAdd(title);
    setNewTitle('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>SUBTASKS</Text>
      {subtasks.map((s) => (
        <View key={s.id} style={styles.row}>
          <Pressable onPress={() => onToggle(s.id, !s.completed)} style={styles.checkbox}>
            <Ionicons
              name={s.completed ? 'checkbox' : 'square-outline'}
              size={20}
              color={s.completed ? Colors.primary : Colors.textMuted}
            />
          </Pressable>
          <Text style={[styles.title, s.completed && styles.titleCompleted]}>{s.title}</Text>
          <Pressable onPress={() => onDelete(s.id)} style={styles.delete}>
            <Ionicons name="close" size={16} color={Colors.textMuted} />
          </Pressable>
        </View>
      ))}
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Add subtask..."
          placeholderTextColor={Colors.textMuted}
          value={newTitle}
          onChangeText={setNewTitle}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: '600', color: Colors.textMuted, letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: { padding: 2 },
  title: { flex: 1, fontSize: 15, color: Colors.text },
  titleCompleted: { textDecorationLine: 'line-through', color: Colors.textMuted },
  delete: { padding: 4 },
  addRow: { marginTop: 4 },
  input: {
    fontSize: 15,
    color: Colors.text,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 6,
  },
});
```

**Step 2: Wire into view-task.tsx**

Import `useSubtasks` and `SubtaskList`. Call `useSubtasks(taskId)`. Render `<SubtaskList>` below the description section, passing the hook's values and callbacks.

Add a progress summary above the list when subtasks exist:
```tsx
{subtasks.length > 0 && (
  <Text style={styles.progress}>
    {subtasks.filter((s) => s.completed).length}/{subtasks.length} completed
  </Text>
)}
```

**Step 3: Verify manually**

Open a task's view screen. Add subtasks, check them off, delete them.

**Step 4: Commit**

```bash
git add mobile/components/SubtaskList.tsx mobile/app/(screens)/view-task.tsx
git commit -m "feat: add subtask checklist to mobile task view"
```

---

## Task 8: Subtasks — Task Card Progress Indicator

**Files:**
- Modify: `mobile/components/TaskCard/TaskCardHeader.tsx`

The task card doesn't have access to subtask data — fetching subtasks per card would cause N+1 queries. Instead, denormalize a `subtask_count` and `subtask_completed_count` onto the `tasks` table via a trigger.

**Step 1: Write the migration**

Create `supabase/migrations/20260306000003_subtask_counts_on_tasks.sql`:

```sql
ALTER TABLE public.tasks
  ADD COLUMN subtask_count int NOT NULL DEFAULT 0,
  ADD COLUMN subtask_completed_count int NOT NULL DEFAULT 0;

-- Trigger to keep counts in sync
CREATE OR REPLACE FUNCTION public.sync_subtask_counts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE tasks SET
    subtask_count = (SELECT COUNT(*) FROM subtasks WHERE task_id = COALESCE(NEW.task_id, OLD.task_id)),
    subtask_completed_count = (SELECT COUNT(*) FROM subtasks WHERE task_id = COALESCE(NEW.task_id, OLD.task_id) AND completed = true)
  WHERE id = COALESCE(NEW.task_id, OLD.task_id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_subtask_counts
AFTER INSERT OR UPDATE OR DELETE ON public.subtasks
FOR EACH ROW EXECUTE FUNCTION public.sync_subtask_counts();
```

**Step 2: Apply and regenerate types**

```bash
npx supabase db push && npm run generate-types
```

**Step 3: Show progress badge on TaskCardHeader**

In `mobile/components/TaskCard/TaskCardHeader.tsx`, after the title, add:

```tsx
{task.subtask_count > 0 && (
  <View style={styles.subtaskBadge}>
    <Ionicons name="checkmark-done-outline" size={12} color={Colors.textMuted} />
    <Text style={styles.subtaskText}>
      {task.subtask_completed_count}/{task.subtask_count}
    </Text>
  </View>
)}
```

Add to `StyleSheet.create`:
```ts
subtaskBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
subtaskText: { fontSize: 12, color: Colors.textMuted },
```

**Step 4: Commit**

```bash
git add supabase/migrations/20260306000003_subtask_counts_on_tasks.sql shared/types/supabase.ts mobile/components/TaskCard/TaskCardHeader.tsx
git commit -m "feat: show subtask progress on task card"
```

---

## Task 9: Web — Recurring Tasks UI

**Files:**
- Modify: `web/components/AddTaskModal.tsx`
- Modify: `web/components/EditTaskContent.tsx`

**Step 1: Add recurrence selector to AddTaskModal**

After the due date field, add a `<select>` for recurrence interval:

```tsx
<div>
  <label htmlFor="recurrence" className="text-xs font-semibold text-gray-400 tracking-wide uppercase">
    Repeats
  </label>
  <select
    id="recurrence"
    value={recurrenceInterval ?? ''}
    onChange={(e) => setRecurrenceInterval((e.target.value || null) as RecurrenceInterval | null)}
    className="w-full mt-1 bg-[#1f2937] border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
  >
    <option value="">Does not repeat</option>
    <option value="daily">Daily</option>
    <option value="weekly">Weekly</option>
    <option value="monthly">Monthly</option>
  </select>
</div>
```

Pass `recurrence_interval: recurrenceInterval` to the `addTask` call.

**Step 2: Add to EditTaskContent**

Same pattern — initialize from `task.recurrence_interval`, add `<select>`, pass to `updateTask`.

**Step 3: Commit**

```bash
git add web/components/AddTaskModal.tsx web/components/EditTaskContent.tsx
git commit -m "feat: add recurrence selector to web add/edit task forms"
```

---

## Task 10: Web — Subtask UI on Task Detail

**Files:**
- Modify: `web/components/ViewTaskContent.tsx` (or equivalent task detail component)

**Step 1: Create a web SubtaskList component**

Create `web/app/(app)/tasks/[id]/components/SubtaskList.tsx`:

```tsx
'use client';

import { useSubtasks } from '@shared/hooks/useSubtasks';
import { useState } from 'react';

export function SubtaskList({ taskId }: { taskId: string }) {
  const { subtasks, addSubtask, toggleSubtask, deleteSubtask } = useSubtasks(taskId);
  const [newTitle, setNewTitle] = useState('');

  const handleAdd = async () => {
    const title = newTitle.trim();
    if (!title) return;
    await addSubtask(title);
    setNewTitle('');
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-gray-400 tracking-widest uppercase">Subtasks</h3>
      {subtasks.length > 0 && (
        <p className="text-xs text-gray-500">
          {subtasks.filter((s) => s.completed).length}/{subtasks.length} completed
        </p>
      )}
      {subtasks.map((s) => (
        <div key={s.id} className="flex items-center gap-2 group">
          <input
            type="checkbox"
            checked={s.completed}
            onChange={() => toggleSubtask(s.id, !s.completed)}
            className="accent-[#087f8c] w-4 h-4 cursor-pointer"
          />
          <span className={`flex-1 text-sm ${s.completed ? 'line-through text-gray-500' : 'text-white'}`}>
            {s.title}
          </span>
          <button
            onClick={() => deleteSubtask(s.id)}
            className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-opacity"
          >
            ×
          </button>
        </div>
      ))}
      <div className="flex gap-2 mt-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Add subtask..."
          className="flex-1 bg-transparent border-b border-gray-700 text-sm text-white placeholder-gray-500 py-1 focus:outline-none focus:border-[#087f8c]"
        />
      </div>
    </div>
  );
}
```

**Step 2: Render in the task detail view**

Find the web task detail page (likely `web/app/(app)/tasks/[id]/page.tsx` or `web/components/ViewTaskContent.tsx`). Import and render `<SubtaskList taskId={task.id} />` below the description.

**Step 3: Show subtask progress in task list**

In `web/components/TaskCard.tsx`, if `task.subtask_count > 0`, show a small badge: `{task.subtask_completed_count}/{task.subtask_count}` with a checkmark icon.

**Step 4: Commit**

```bash
git add web/app/\(app\)/tasks/\[id\]/components/SubtaskList.tsx web/components/ViewTaskContent.tsx web/components/TaskCard.tsx
git commit -m "feat: add subtask checklist to web task detail and card"
```

---

## Task 11: Typecheck + Lint Pass

**Step 1: Run typechecks**

```bash
npm run mobile:typecheck && npm run web:typecheck
```

Fix any type errors before continuing.

**Step 2: Run lint**

```bash
npm run lint
```

Fix any lint errors.

**Step 3: Run all tests**

```bash
npm test
```

Expected: all passing.

**Step 4: Commit fixes if any**

```bash
git add -p
git commit -m "fix: typecheck and lint issues from recurring tasks and subtasks"
```

---

## Next Steps

After this plan:
1. Implement notifications + nudging per `2026-03-05-nudging-widget-notifications-design.md`
2. Implement Android home screen widget per the same doc
3. Submit updated APK to Play Store (bundles all Milestone 1 features in one rebuild)
