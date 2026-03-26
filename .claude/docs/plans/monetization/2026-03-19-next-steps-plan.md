# Monetization: Next Steps Plan (2026-03-19)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

This plan covers the remaining monetization work plus new ideas captured from the 2026-03-19 backlog review. Everything is sequenced by ROI: conversion impact first, retention second, research last.

**Strategy reference:** `2026-03-19-monetization-strategy.md`

---

## Shipped (do not re-implement)

| Feature | Status |
|---------|--------|
| CSV / JSON export | Done |
| Payment infra (RevenueCat + webhook) | Done |
| Focus / Pomodoro (Pro) | Done |
| Advanced analytics (mobile + web) | Done |
| Goals on Insights tab | Done |
| Subscription management UI | Done |
| Advanced recurrence patterns (Pro) | Done |
| "Forget to start" smart reminders | Done |

---

## Task 1: Advanced Recurrence Patterns (Pro) — IMMEDIATE

**Why now:** Tier gate is already wired (`advancedRecurrence: true` for Pro). This is the lowest-effort remaining conversion lever — power users who plan recurring work are exactly the people who pay.

**Skills:** @scopedin-brand-guidelines, @vercel-react-native-skills

**Files:**
- Modify: `shared/validation/taskForm.ts` — extend `RECURRENCE_INTERVALS` and add `RecurrencePattern` type
- Modify: `shared/utils/recurrence.ts` — extend `calculateNextDueDate` for new patterns
- Create: `supabase/migrations/YYYYMMDD_advanced_recurrence.sql` — add `recurrence_pattern jsonb` column
- Modify: `mobile/components/RecurrencePicker.tsx` — add advanced options with Pro gate
- Modify: `web/components/TaskFormFields.tsx` — same for web
- Modify: `shared/hooks/useTasks.ts` — persist and read `recurrence_pattern`

---

### Step 1: DB migration

```sql
-- supabase/migrations/YYYYMMDD_advanced_recurrence.sql
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS recurrence_pattern jsonb;

COMMENT ON COLUMN public.tasks.recurrence_pattern IS
  'Pro-only advanced recurrence. JSON shape:
   { type: "every_n_days", n: number }
   { type: "weekdays", days: number[] }  -- 0=Sun, 1=Mon, ..., 6=Sat
   { type: "nth_weekday", week: number, day: number }  -- e.g. 2nd Tuesday: {week:2, day:2}
   null = use recurrence_interval (basic)';
```

No RLS change needed — `tasks` policies already cover user_id equality.

Run locally: `supabase db reset`

---

### Step 2: Shared types and validation

In `shared/validation/taskForm.ts`:

```ts
// Add alongside existing RECURRENCE_INTERVALS
export type RecurrencePattern =
  | { type: 'every_n_days'; n: number }
  | { type: 'weekdays'; days: number[] }           // 0–6, Sunday = 0
  | { type: 'nth_weekday'; week: number; day: number };  // week 1–5, day 0–6

// Add to both form schemas
recurrence_pattern: z.custom<RecurrencePattern>().nullable().optional(),
```

---

### Step 3: Extend recurrence utils

In `shared/utils/recurrence.ts`, extend `calculateNextDueDate` to accept an optional `pattern`:

```ts
export function calculateNextDueDate(
  currentDueDate: string,
  interval: RecurrenceInterval | null,
  pattern?: RecurrencePattern | null,
): string
```

**`every_n_days`:** Add `n` days.

**`weekdays`:** Find the next day-of-week in `days` array after current date (wrap week).
- Sort `days` ascending, pick the smallest `d` where `d > currentDayOfWeek`, else pick `days[0]` next week.

**`nth_weekday`:** Find the `week`-th occurrence of `day` in the next calendar month.
- If today is before or on that date this month, use this month's occurrence; else next month's.

Keep existing `interval` logic intact — `pattern` takes priority when present.

---

### Step 4: Mobile picker UI

In `mobile/components/RecurrencePicker.tsx`:

Free users see:
- None | Daily | Weekly | Monthly (unchanged)

Pro users additionally see under a "Pro" header:
- Every N days (number input, 2–30)
- Specific weekdays (multi-select: M T W T F S S chips)
- Nth weekday of month (week picker 1st–5th + day picker)

Free users see the Pro options greyed out with a lock icon and upgrade prompt.

**UX pattern:** Use a bottom sheet with two sections (Basic / Advanced). Show a `PRO` badge chip next to the Advanced section header.

---

### Step 5: Web picker UI

In `web/components/TaskFormFields.tsx`:

Same options as mobile. Use a `<Select>` for the basic interval (existing), then conditionally render an advanced panel below it when the user picks an advanced option. Gate with `getTierLimits(tier).advancedRecurrence`.

---

### Step 6: Hook persistence

In `shared/hooks/useTasks.ts` (and `mobile/hooks/useTasks.ts` SQLite path):

- Read `recurrence_pattern` from DB row alongside `recurrence_interval`
- Write `recurrence_pattern` on create/update
- In task completion handler, pass `pattern` through to `calculateNextDueDate`

SQLite: add `recurrence_pattern TEXT` column to local schema; check `pragma_table_info` and `ALTER TABLE` if missing (same pattern used for the `category` removal).

---

### Step 7: Tests

- `tests/unit/shared/utils/recurrence.test.ts` — add cases for all three pattern types including week wrap, month boundary, 5th weekday
- Use the `test-writer` agent, passing the updated `recurrence.ts` and existing recurrence tests as context

---

### Step 8: Commit

```bash
git commit -m "feat: add advanced recurring task patterns for pro users"
```

---

## Task 2: "Forget to Start" Smart Reminders — NEAR TERM

**Priority:** HIGH (Cooper's own task list). **Tag:** core UX (not Pro-gated). **Effort:** ~2h.

**Why this matters for monetization:** Low daily active use means users never bump into the Pro paywalls. A user who logs into ScopedIn every day is 3–5× more likely to convert than a weekly user. This is a retention foundation, not a conversion lever directly.

**Problem:** Users plan tasks in ScopedIn but forget to hit Start when they begin work. Time goes untracked, analytics are useless, habits don't form.

**Recommendation: two lightweight notifications, both opt-in from settings.**

---

### Notification 1: Morning digest nudge

At a user-configured time (default 9:00 AM), send:

> **"Ready to focus? You have 3 tasks planned today."**
> Tap to open your task list.

- Deep link → tasks tab / index
- Only fires if user has ≥1 pending task due today or without a due date (pending)
- Scheduling: `expo-notifications` with `NotificationTriggerInput.DailyTrigger` (repeating daily at the configured hour)
- Cancel and reschedule when user changes the time in settings

**Mobile-only** (push notifications don't exist on web in this context).

---

### Notification 2: End-of-day inactivity nudge

If the user has not started any task by 5:00 PM:

> **"No tasks logged today — still working? Tap to track your time."**

- Only fires if `actual_seconds = 0` for all tasks modified today (check last sync timestamp as a proxy; this is a local heuristic, not a Supabase query)
- Deep link → tasks tab

---

### Files to modify

| File | Change |
|------|--------|
| `mobile/app/(tabs)/settings.tsx` | Add "Reminders" section: morning nudge toggle + time picker, evening nudge toggle |
| `mobile/hooks/useTaskReminders.ts` (new) | Schedule / cancel both notifications based on settings; reads pending-task count from `useTasks` |
| `shared/types/supabase.ts` (no change) | — |
| `mobile/lib/db.ts` | Store reminder preferences in a local table (`preferences` key-value table, or AsyncStorage) |

Persist reminder settings in AsyncStorage (not Supabase — these are device-local preferences).

---

### Step-by-step

**Step 1:** Add preferences storage helper in `mobile/lib/reminderPrefs.ts` — `getReminderPrefs() / setReminderPrefs()` using AsyncStorage with a typed schema.

**Step 2:** Create `mobile/hooks/useTaskReminders.ts`:
- On mount, read prefs from AsyncStorage
- Schedule or cancel notifications via `expo-notifications` based on toggle state
- Expose `{ prefs, updatePrefs }` to settings screen

**Step 3:** Add "Reminders" section to mobile settings screen. Two toggles, time picker for morning nudge. Clean, minimal — two rows.

**Step 4:** Handle notification tap → deep link to tasks tab (already works via existing `setupNotificationHandler` in `_layout.tsx`).

**Step 5:** Commit

```bash
git commit -m "feat(mobile): add daily task reminder notifications"
```

---

### Non-goal

No AI component in v1. The AI angle (predicting when the user typically works and sending the nudge at the right time) is interesting but adds complexity. V1 is a configurable daily notification — ship it and see if habit formation metrics improve.

---

## Task 3: Document Ingestion → Task Creation (AI Pro)

**Priority:** Future idea. **Tag:** AI Pro feature. **Effort:** ~3–4h.

**From screenshot:** "Make the app able to take in a list of documents and analyze them to create tasks."

This is a strong AI paywall because:
- Uses LLM credits (natural cost gate)
- High perceived value ("paste your project brief, get your task list")
- Differentiated from anything in free tier

---

### What it does

User uploads or pastes a document (meeting notes, project brief, email thread, requirements doc). The app analyzes it and suggests a list of tasks to create. User reviews, edits, and confirms. Confirmed tasks are created in bulk.

---

### Architecture

**Edge function:** `supabase/functions/ingest-document/index.ts`
- Accept `{ text: string, projectId?: string }` in request body
- Auth check + Pro tier check + consume 1 AI credit
- Call Groq (e.g. `llama-3.3-70b-versatile` or `mixtral-8x7b-32768`) with a structured prompt requesting `{ tasks: [{ title, priority, estimated_minutes }] }`
- Use Groq's JSON mode (`response_format: { type: 'json_object' }`) for reliable structured output
- Return the task list as JSON

**Mobile UI:** `mobile/app/(screens)/ingest-document.tsx`
- Text area for paste (multiline input), or "Share" extension target (future)
- Project selector (optional)
- "Analyze" button
- Result: scrollable list of suggested tasks with checkboxes; user picks which to keep
- "Create X tasks" confirm button → calls `useTasks.addTask` in bulk

**Web UI:** `web/app/(app)/tasks/components/IngestDocumentModal.tsx` (or drawer)
- Same flow: paste → analyze → review → create
- Gate with Pro tier; free users see "Pro feature" message

---

### Files

| File | Purpose |
|------|---------|
| `supabase/functions/ingest-document/index.ts` | Edge function: auth, Pro check, Gemini call, return tasks |
| `supabase/config.toml` | Add `[functions.ingest-document]` entry (`verify_jwt = true`) |
| `mobile/app/(screens)/ingest-document.tsx` | Mobile screen |
| `web/app/(app)/tasks/components/IngestDocumentModal.tsx` | Web modal |
| `shared/services/llm/service.ts` | Add `AIAnalysisErrorCode` entries if needed |

---

### Prompt design (Groq)

```
You are a task extraction assistant. Given the text below, identify all action items, tasks, or to-dos that a person should complete.

Return ONLY valid JSON in this exact format:
{
  "tasks": [
    { "title": "string", "priority": 1|2|3, "estimated_minutes": number }
  ]
}

Priority: 1=high, 2=medium, 3=low. Estimated minutes should be realistic (15–120).
Extract at most 20 tasks. If no clear tasks exist, return { "tasks": [] }.

TEXT:
<user text here>
```

Use Groq's `response_format: { type: 'json_object' }` to enforce structured output. Groq's JSON mode is reliable across `llama-3.3-70b-versatile` and `mixtral-8x7b-32768` — prefer the former for quality, the latter if latency matters more.

**Env var:** `GROQ_API_KEY` (add to `supabase/.env` and EAS secrets).

---

### Commit

```bash
git commit -m "feat: add document ingestion for AI task creation (Pro)"
```

---

## Task 4: Research Items (no immediate build)

These came from the 2026-03-19 screenshot and are worth capturing for future planning.

---

### Granola integration

**What Granola is:** AI meeting notes app. Records meetings, generates structured notes and action items automatically.

**Integration hypothesis:** Granola exports action items as a list. ScopedIn could accept that list (via URL scheme, share sheet, or Granola's API if they have one) and create tasks from it. This is essentially the document ingestion feature (Task 3) applied specifically to meeting notes.

**Research needed:**
- Does Granola have a public API or webhook system?
- Can ScopedIn register as a share target for Granola exports?
- What format does Granola export action items in?

**Verdict:** Low priority until Task 3 ships. If document ingestion works well for text paste, meeting notes work too — no special Granola integration needed until users specifically ask for it.

---

### Glean AI integration

**What Glean is:** Enterprise AI search and knowledge management. Indexes Slack, Confluence, Jira, Drive, etc. and surfaces relevant documents.

**Integration hypothesis:** When a user adds a task in ScopedIn, Glean could surface related docs/context. Or Glean surfaces tasks from ScopedIn when searching for related work.

**Fit assessment:** Glean is enterprise/B2B. ScopedIn is personal productivity. The audiences don't overlap yet. No near-term action. Revisit if ScopedIn grows a B2B angle (team task management) — Glean integration would make sense as an enterprise feature.

**Research needed before any build:** Does Glean have an external developer API? Is the target user segment there? Hold until there's evidence of enterprise users in the PostHog data.

---

## Phase 3 (unchanged, still planned)

See `2026-03-15-phase3-big-ticket-features.md` for full specs. Updated order:

| # | Feature | Notes |
|---|---------|-------|
| 1 | Advanced recurrence (Task 1 above) | Ship first — already gated |
| 2 | "Forget to start" reminders (Task 2 above) | Core UX; ship before calendar |
| 3 | Document ingestion (Task 3 above) | AI Pro; ship when credits system validated |
| 4 | Google Calendar sync | Highest retention bet; OAuth complexity |
| 5 | AI Daily Planner | After calendar (needs calendar data for scheduling) |

---

## What's NOT next

- Custom themes / accent colors — deferred, low conversion impact
- Shareable stat cards — deferred, no revenue signal
- GitHub integration — deferred, niche audience
- Glean / Granola integrations — research only; no build until signal

---

## Metrics to watch before building Phase 3 features

Before investing in calendar sync or AI planner, confirm these signals:
- **Focus sessions per DAU** — if focus isn't being used, the habit value isn't landing
- **Analytics section views** — are users reaching the Pro-gated section?
- **Export attempts** — how many free users try to export?
- **Subscriber M1 retention** — are subscribers staying past month 1?

If focus sessions are low, fix the "forget to start" UX (Task 2) before building more Pro features.
