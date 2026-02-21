# "What Went Wrong?" at Completion — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add optional completion notes when marking a task complete; modal/sheet with preset chips + optional text, stored in `tasks.completion_notes`, feeds AI analysis.

**Architecture:** DB migration adds column; shared constants; web modal + mobile sheet; `completeTask` accepts optional `completion_notes`; parents show modal on Complete tap; analyze-tasks includes completion_notes in prompt.

**Tech Stack:** Supabase migrations, React/Next.js, React Native/Expo, shared TypeScript

---

### Task 1: Database migration

**Files:**
- Create: `supabase/migrations/20260220000001_add_completion_notes.sql`

**Step 1: Create migration**

```sql
-- Add completion_notes to tasks
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS completion_notes text;
```

**Step 2: Run migration locally**

```bash
cd /Users/cwharris/Documents/GitHubProjects/ScopedIn && npx supabase db reset
```

Expected: Migration applies. Verify: `psql` or Supabase Studio shows `completion_notes` on `tasks`.

**Step 3: Regenerate types**

```bash
npm run generate-types
```

Expected: `shared/types/supabase.ts` includes `completion_notes` in tasks Row/Insert/Update.

**Step 4: Commit**

```bash
git add supabase/migrations/20260220000001_add_completion_notes.sql shared/types/supabase.ts
git commit -m "feat: add completion_notes column to tasks"
```

---

### Task 2: Shared completion reasons constants

**Files:**
- Create: `shared/constants/completionReasons.ts`

**Step 1: Create file**

```ts
export const COMPLETION_REASONS = [
  { id: 'interruptions', label: 'Interruptions' },
  { id: 'scope_creep', label: 'Scope creep' },
  { id: 'unclear_requirements', label: 'Unclear requirements' },
  { id: 'went_smoothly', label: 'Went smoothly' },
  { id: 'other', label: 'Other' },
] as const;

export type CompletionReasonId = (typeof COMPLETION_REASONS)[number]['id'];
```

**Step 2: Export from shared**

Add to `shared/constants/index.ts` or create if missing: `export * from './completionReasons';`

**Step 3: Commit**

```bash
git add shared/constants/
git commit -m "feat: add completion reasons constants"
```

---

### Task 3: Extend useTasks.completeTask to accept completion_notes

**Files:**
- Modify: `shared/hooks/useTasks.tsx`

**Step 1: Update completeTask signature and body**

Change `completeTask(id: string)` to:

```ts
const completeTask = useCallback(
  async (id: string, options?: { completion_notes?: string }) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return { error: 'Task not found' };
    // ... existing finalActualSeconds logic ...
    const updates = {
      status: TASK_STATUS.COMPLETED,
      started_at: null,
      actual_seconds: finalActualSeconds,
      completed_at: now,
      ...(options?.completion_notes != null && options.completion_notes !== ''
        ? { completion_notes: options.completion_notes.trim() }
        : {}),
    };
    // Use updates in optimistic setTasks and supabase.update(updates)
```

**Step 2: Update optimistic update and Supabase call**

Ensure both use the same `updates` object including optional `completion_notes`.

**Step 3: Commit**

```bash
git add shared/hooks/useTasks.tsx
git commit -m "feat: completeTask accepts optional completion_notes"
```

---

### Task 4: Web CompletionNotesModal component

**Files:**
- Create: `web/components/CompletionNotesModal.tsx`
- Modify: `web/components/TasksPageContent.tsx` (or parent that renders TaskCards)

**Step 1: Create modal component**

```tsx
'use client';

import { COMPLETION_REASONS } from '@shared/constants/completionReasons';
import { Task } from '@shared/types';
import { X } from 'lucide-react';

interface CompletionNotesModalProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (notes: string | null) => void;
}

export function CompletionNotesModal({
  task,
  isOpen,
  onClose,
  onSubmit,
}: CompletionNotesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState('');

  const handleToggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDone = () => {
    const parts: string[] = [];
    if (selected.size > 0) {
      parts.push(Array.from(selected).join(', '));
    }
    if (details.trim()) parts.push(details.trim());
    onSubmit(parts.length > 0 ? parts.join('. ') : null);
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  const handleSkip = () => {
    onSubmit(null);
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background-secondary mx-4 max-w-md rounded-xl border border-border p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">How did it go?</h3>
          <button onClick={handleSkip} className="text-text-muted hover:text-white">
            <X size={20} />
          </button>
        </div>
        <p className="text-text-muted mb-4 text-sm">"{task.name}"</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {COMPLETION_REASONS.map((r) => (
            <button
              key={r.id}
              onClick={() => handleToggle(r.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                selected.has(r.id)
                  ? 'bg-primary text-white'
                  : 'bg-background border border-border text-text-secondary hover:bg-background-tertiary'
              }`}>
              {r.label}
            </button>
          ))}
        </div>
        <textarea
          placeholder="Add details (optional)"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="border-border bg-background mb-4 w-full rounded-lg border px-3 py-2 text-sm text-white placeholder:text-text-muted"
          rows={2}
        />
        <div className="flex gap-2">
          <button
            onClick={handleSkip}
            className="flex-1 rounded-lg border border-border px-4 py-2 text-sm text-text-secondary hover:bg-background-tertiary">
            Skip
          </button>
          <button
            onClick={handleDone}
            className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
```

(Fix: add missing `useState` import from React.)

**Step 2: Integrate in TasksPageContent**

- State: `completingTask: { id: string; task: Task } | null`
- `onComplete` passed to TaskCard: `(id) => { const t = tasks.find(...); if (t) setCompletingTask({ id, task: t }); }`
- Render CompletionNotesModal when `completingTask`; onSubmit calls `completeTask(completingTask.id, { completion_notes: notes })` then `setCompletingTask(null)`.

**Step 3: Commit**

```bash
git add web/components/CompletionNotesModal.tsx web/components/TasksPageContent.tsx
git commit -m "feat(web): add completion notes modal on task complete"
```

---

### Task 5: Mobile CompletionNotesSheet component

**Files:**
- Create: `mobile/components/CompletionNotesSheet.tsx`
- Modify: `mobile/app/(tabs)/index.tsx` (or parent)

**Step 1: Create sheet**

Use `Modal` from react-native with `presentationStyle="pageSheet"` or bottom-sheet style. Same UX as web: chips, optional details, Skip/Done. Use `COMPLETION_REASONS` from shared.

**Step 2: Integrate in HomeScreen**

Same pattern: `completingTask` state, `onComplete` opens sheet, sheet onSubmit → `completeTask(id, { completion_notes })`.

**Step 3: Commit**

```bash
git add mobile/components/CompletionNotesSheet.tsx mobile/app/(tabs)/index.tsx
git commit -m "feat(mobile): add completion notes sheet on task complete"
```

---

### Task 6: AI analyze-tasks includes completion_notes

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`
- Modify: `supabase/functions/analyze-tasks/prompts.ts` and/or `prompts/analysis.md`

**Step 1: Add completion_notes to select and TaskForAnalysis**

In `fetchRicherTaskData`, add `completion_notes` to the select and to `TaskForAnalysis` interface. Include in `taskDataForPrompt`: `completionNotes: t.completion_notes ?? null`.

**Step 2: Update prompt**

In analysis prompt, add instruction: "Each task may have completion_notes (e.g. 'interruptions', 'scope_creep', 'went_smoothly'). Use these to explain why estimates were off and surface patterns (e.g. 'When you noted interruptions, tasks ran 40% over')."

**Step 3: Commit**

```bash
git add supabase/functions/analyze-tasks/
git commit -m "feat(ai): include completion_notes in analysis prompt"
```
