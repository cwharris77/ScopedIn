# Recurrence Redesign Plan

> **Status:** Design / planning. Current implementation ships in Milestone 1; this plan guides a follow-up iteration to make recurrence clearer and more intuitive.

**Goal:** Make recurring task behavior predictable, understandable, and well-communicated in the UI.

---

## Current Behavior (as shipped)

- **Trigger:** Completion-triggered — when you complete a task, the next instance is created immediately.
- **Next due date:** Calculated from the **original task's due date** (not completion date).
  - Daily: `due_date + 1 day`
  - Weekly: `due_date + 7 days`
  - Monthly: `due_date + 1 month`
- **No due date:** If the task has no due date, the next instance also has no due date.
- **Late completion:** If you complete a task after its due date, the next due date can be today or in the past.

**Confusion points:**
1. Base date is the original due date, not when you complete — unintuitive.
2. "Repeats" / "Daily" / "Weekly" / "Monthly" doesn't explain completion-triggered behavior.
3. No due date + recurring produces vague behavior.
4. Late completion produces surprising next-due dates.

---

## Design Options

### Option A: Use Completion Date as Base (Recommended)

**Logic:** Next due date = completion date + interval.

- Complete today (March 6) → next due tomorrow (daily), March 13 (weekly), April 6 (monthly).
- Complete yesterday (March 5) → next due March 6 (daily), March 12 (weekly), April 5 (monthly).

**Edge case:** Completion date + interval could be in the past (e.g. complete March 1, weekly → March 8 is in the past if today is March 15). **Rule:** `next_due = max(completion_date + interval, today)` — never create a next task due in the past.

**Pros:** Intuitive — "when I finish today, the next one is due tomorrow."
**Cons:** Slight complexity for past-due handling.

---

### Option B: Require Due Date for Recurring

**Rule:** If recurrence is set, due date is required. Validation blocks save when recurrence is selected and due date is empty.

**Pros:** No ambiguity; always have a clear base for "next due."
**Cons:** Less flexible for users who want recurring tasks without deadlines.

---

### Option C: Hybrid — Completion Date Base + Optional Due Date

**Logic:**
- If task has due date: next due = `max(completion_date + interval, due_date + interval)` — use the later of "completion-based" and "original-due-based" to avoid creating past-due tasks.
- Simpler: **always** use completion date. Next due = `completion_date + interval`, clamped to `>= today`.

**No due date:** Allowed. Next due = completion date + interval (clamped to today). So "daily" with no due date still creates next task due tomorrow when you complete today.

**Pros:** Flexible; completion date is the primary mental model.
**Cons:** Slightly more logic.

---

## Recommended Direction: Option A + UX Improvements

### 1. Change Logic (useTasks.tsx)

- Base next due date on **completion date** (today at completion time), not `task.due_date`.
- Formula: `nextDueDate = completionDate + interval` (as YYYY-MM-DD).
- Clamp: `nextDueDate = max(nextDueDate, today)` — never create a next task due in the past.
- If no due date on original: still create next task; use completion date + interval.

### 2. Require Due Date for Recurring (Optional)

- Add validation: when `recurrence_interval` is set, `due_date` is required.
- Simpler UX: users always know what "next" means.
- **Alternative:** Allow no due date; helper text: "Next task will be due [tomorrow / in 7 days / next month] when you complete this one."

### 3. UX Copy Updates

- **Label:** "Repeats after completion" (clearer than "Repeats").
- **Options:** "Daily (next due tomorrow)" / "Weekly (next due in 7 days)" / "Monthly (next due next month)" — or keep short labels with helper text.
- **Helper text:** "Completing this task creates a new one due [tomorrow / in 7 days / next month]."
- **Tooltip / info icon:** Optional; expand on first-time or hover.

### 4. Edge Cases to Handle

| Scenario | Behavior |
|----------|----------|
| Complete on due date | Next due = completion date + interval |
| Complete before due date | Next due = completion date + interval |
| Complete after due date | Next due = completion date + interval, clamped to >= today |
| No due date, complete today | Next due = tomorrow (daily), etc. |
| Recurring + no due date | Allowed; next due from completion date |

---

## Implementation Tasks (when ready)

1. **Update `completeTask` in useTasks.tsx**
   - Use `new Date()` (completion time) as base instead of `task.due_date`.
   - Apply interval, format as YYYY-MM-DD.
   - Clamp to `>= today`.

2. **Update validation (optional)**
   - If requiring due date: add `due_date` required when `recurrence_interval` is set in taskForm schema.

3. **Update UX copy**
   - Mobile: add-task, edit-task — label + helper text.
   - Web: AddTaskModal, EditTaskContent — label + helper text.
   - Consider dynamic helper: "Next task due tomorrow" when Daily selected.

4. **Add unit tests**
   - Test `computeNextDueDate(completionDate, interval)` with various inputs.
   - Test clamping (completion in past, interval produces past date).

---

## Open Questions

- [ ] Require due date for recurring, or allow no due date?
- [ ] Clamp to today, or allow past due dates (e.g. for backlog)?
- [ ] Dynamic helper text ("Next due tomorrow") vs static ("Completing creates next with next due date")?

---

## References

- Current implementation: `shared/hooks/useTasks.tsx` (completeTask)
- Plan: `.claude/docs/plans/tasks/2026-03-05-milestone-1-recurring-subtasks.md`
