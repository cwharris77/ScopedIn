# "What Went Wrong?" at Completion — Design

**Date:** 2026-02-20
**Status:** Approved
**Scope:** Optional completion notes when marking a task complete (mobile + web)

## Overview

When a user marks a task complete, we show a lightweight modal/sheet: "How did it go?" with preset chips and optional free text. This data feeds AI analysis and helps users reflect on why estimates went wrong (or right).

## Data Layer

### New column: `completion_notes`

- **Table:** `tasks`
- **Type:** `text`, nullable
- **Migration:** `ADD COLUMN completion_notes text`
- **Usage:** Stores either preset labels (comma-separated) or free text. Format: `"interruptions"` or `"interruptions, scope_creep"` or `"interruptions. Had to fix legacy auth."`

### Preset constants (shared)

```ts
// shared/constants/completionReasons.ts
export const COMPLETION_REASONS = [
  { id: 'interruptions', label: 'Interruptions' },
  { id: 'scope_creep', label: 'Scope creep' },
  { id: 'unclear_requirements', label: 'Unclear requirements' },
  { id: 'went_smoothly', label: 'Went smoothly' },
  { id: 'other', label: 'Other' },
] as const;
```

Chips are multi-select. Submitting: join selected ids with commas; if "Other" + optional details, append `. ` + details.

## UI Flow

1. User taps "Complete" (web TaskCard) or "Finish" (mobile TaskCard).
2. **Completion modal/sheet** opens instead of completing immediately.
3. Content: "How did it go?" + preset chips (multi-select) + optional "Add details" text input.
4. Buttons: **Skip** (complete without notes) | **Done** (complete with notes).
5. On Done/Skip: close modal, call `completeTask(id, { completion_notes?: string })`, optimistic update.

## Components

| Platform | Component | Description |
|----------|-----------|-------------|
| Web | `CompletionNotesModal` | Modal with chips + optional text, Skip/Done |
| Mobile | `CompletionNotesSheet` | Bottom sheet (or modal) with same UX |

Both use shared `COMPLETION_REASONS` and same submission logic.

## API Changes

### `useTasks.completeTask`

**Before:** `completeTask(id: string) => Promise<{ data?, error? }>`

**After:** `completeTask(id: string, options?: { completion_notes?: string }) => Promise<{ data?, error? }>`

- Pass `completion_notes` to Supabase update when provided.

## AI Integration

- Add `completion_notes` to `TaskForAnalysis` and `taskDataForPrompt` in `analyze-tasks/data.ts`.
- Update analysis prompt to include: "For each task, completion_notes (if any) explain why the estimate was off: e.g. interruptions, scope_creep, unclear_requirements, went_smoothly."
- AI can surface patterns: "When you noted 'interruptions', tasks averaged 40% over estimate."

## TaskCard / Complete Flow

- **Web:** `onComplete` → open `CompletionNotesModal` with `task`, `onSubmit(notes?)`, `onSkip`.
- **Mobile:** `onComplete` → open `CompletionNotesSheet` with same.
- Parents (TasksPageContent, HomeScreen) pass a wrapper: `onComplete={(id) => setCompletingTask({ id, task })}` to trigger modal; modal's onSubmit calls `completeTask(id, { completion_notes })`.

## Error Handling

- If `completeTask` fails after user submits, revert optimistic update and show toast/alert.
- Modal/sheet stays open on error so user can retry.

## Out of Scope

- Editing completion_notes after the fact (edit screen) — can add later.
- Analytics breakdown by completion_reason — Phase 2.
