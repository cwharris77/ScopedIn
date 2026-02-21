# Due Dates Implementation Plan (Ticket 1)

> **For Claude:** Use subagent-driven-development. One branch + PR per ticket.

**Goal:** Add optional `due_date` to tasks and wire it into create/edit on web and mobile.

**Architecture:** Add `due_date timestamptz` column via migration. Extend task forms (web AddTaskModal, EditTaskContent; mobile add-task, edit-task) with optional date picker. Types flow from Supabase schema via `generate-types`.

**Tech Stack:** Supabase, React/Next.js, React Native/Expo, shared validation

---

## Task 1: Migration and types

**Files:**
- Create: `supabase/migrations/20260221200000_add_due_date_to_tasks.sql`
- Modify: `shared/types/supabase.ts` (regenerate after migration: `npm run generate-types`)

**Step 1: Create migration**

```sql
-- Add optional due_date to tasks
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS due_date timestamptz;
```

**Step 2: Run migration locally**

```bash
npx supabase db reset
# or: npx supabase migration up
```

**Step 3: Regenerate types**

```bash
npm run generate-types
```

**Step 4: Commit**

```bash
git add supabase/migrations/20260221200000_add_due_date_to_tasks.sql shared/types/supabase.ts
git commit -m "feat: add due_date column to tasks"
```

---

## Task 2: Web AddTaskModal — due date field

**Files:**
- Modify: `web/components/AddTaskModal.tsx`
- Reference: `web/components/TaskFormFields.tsx` (may need due_date prop)

**Requirements:**
- Add optional due date state (ISO date string or null).
- Add date input (HTML `input type="date"` or similar) — optional, user can leave blank.
- Include `due_date` in the payload passed to `onAdd`. If empty, pass `null`.

**Step 1:** Add state `dueDate: string | null` (e.g. `''` or `'2026-02-22'`).
**Step 2:** Add date input UI. Place after Project or Priority, before Duration.
**Step 3:** In `handleSubmit`, pass `due_date: dueDate || null` to `onAdd`.
**Step 4:** Ensure parent (`TasksPageContent`) passes `due_date` through to the add-task handler. Check `TasksPageContent` and the handler that calls `addTask`.

---

## Task 3: Web EditTaskContent — due date field

**Files:**
- Modify: `web/components/EditTaskContent.tsx`

**Requirements:**
- Load `task.due_date` into form state (format as YYYY-MM-DD for input).
- Add date input; allow clearing.
- Include `due_date` in updates object on save.

---

## Task 4: Mobile add-task — due date field

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx`

**Requirements:**
- Add optional due date state.
- Use React Native date picker or `DateTimePicker` from `@react-native-community/datetimepicker` (if available) or a simple text input for date. If no date picker, use `TextInput` with placeholder "YYYY-MM-DD" and basic validation.
- Pass `due_date` to `addTask` (ISO string or null).

**Note:** If the project doesn't have `@react-native-community/datetimepicker`, use `TextInput` with `keyboardType` and placeholder for now. Simplicity over perfection for MVP.

---

## Task 5: Mobile edit-task — due date field

**Files:**
- Modify: `mobile/app/(screens)/edit-task.tsx`

**Requirements:**
- Load `task.due_date` into form state.
- Add date input (same approach as add-task).
- Include `due_date` in `updateTask` payload.

---

## Task 6: TaskCard / task list — show due date

**Files:**
- Modify: `mobile/components/TaskCard.tsx` (if exists)
- Modify: `web/components/*` for task row/card display

**Requirements:**
- When `task.due_date` is set, display it (e.g. "Due Feb 22" or short format).
- Keep it subtle; don't overwhelm the card.
- Check where tasks are rendered in list view on both platforms.

---

## Verification

- Create task with due date on web — persists, shows in list.
- Create task without due date — works as before.
- Edit task: set, change, clear due date — all work.
- Same on mobile.
- `npm run generate-types` succeeds after migration.
- `npm run web:build` and `npm run mobile:typecheck` pass.
