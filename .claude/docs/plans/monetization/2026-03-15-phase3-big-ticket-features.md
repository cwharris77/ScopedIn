# Phase 3: Big-Ticket Pro Features — Focus Timer, Calendar Sync, AI Planning

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the high-effort, high-value features that drive long-term retention and justify the subscription. These are the features that make users say "I can't go back to free."

**Architecture:** Calendar sync requires OAuth + a new Edge Function for Google Calendar API. AI daily planning requires an LLM call (Groq/Gemini) with real cost — natural paywall. Focus timer is a new UI mode layered on the existing time tracking system.

**Tech Stack:** Google Calendar API, Supabase Edge Functions, Groq/Gemini API, Expo notifications (focus timer), React Native Animated API.

**Depends on:** Phase 1 (payment integration), Phase 2 (pro features).

**Status as of 2026-03-19 (docs synced to repo — see `2026-03-19-monetization-strategy.md` for current ordering):**
- Task 1 (Google Calendar Sync): **Planned / next major retention bet** after advanced recurrence
- Task 2 (AI Daily Planner): **Planned** — after calendar in strategy stack
- Task 3 (Focus Timer): **SHIPPED** — see `completed/2026-03-20-focus-pomodoro-plan.md` (`mobile/app/(screens)/focus-session.tsx`, `web/components/FocusModePanel.tsx`, `shared/constants/focusTimer.ts`, `canFocusMode` in `tierGating.ts`)
- Task 4 (GitHub Integration): **DEFERRED indefinitely** — niche developer audience; validate demand first

---

## Task 1: Google Calendar Sync (Pro-only)

**Files:**
- Create: `supabase/functions/google-calendar-sync/index.ts`
- Create: `supabase/migrations/YYYYMMDD_google_calendar_tokens.sql`
- Create: `mobile/app/(screens)/calendar-connect.tsx`
- Create: `shared/services/calendar/googleCalendar.ts`
- Modify: `mobile/app/(tabs)/settings.tsx`
- Modify: `web/app/(app)/settings/page.tsx`

**What to build:**

Two-way sync between ScopedIn tasks and Google Calendar events.

**Step 1: OAuth + token storage**

- Create a migration for `google_calendar_tokens` table (encrypted refresh tokens, user_id, calendar_id)
- Build an OAuth flow: user connects Google account → store refresh token
- Edge Function refreshes access tokens as needed

**Step 2: Sync logic**

- Tasks with due dates → create/update Google Calendar events
- Google Calendar events → optionally import as tasks
- Sync runs on: task create/update, periodic background job, manual refresh

**Step 3: Mobile UI**

- "Connect Google Calendar" button in settings (pro-only)
- OAuth web browser flow via `expo-web-browser`
- Toggle for auto-sync on/off
- Show connected calendar name

**Step 4: Web UI**

- Same connect flow in web settings
- OAuth redirect flow (standard Next.js)

**Step 5: Considerations**

- Google Calendar API has a free tier of 1M requests/day (more than enough)
- Store only refresh tokens; access tokens are short-lived
- Rate limit sync to prevent API abuse
- Handle token revocation gracefully

**Step 6: Commit**

```bash
git commit -m "feat: add Google Calendar two-way sync for pro users"
```

---

## Task 2: AI Daily Planner (Pro-only)

**Files:**
- Create: `supabase/functions/ai-daily-plan/index.ts`
- Create: `mobile/app/(screens)/daily-plan.tsx`
- Create: `mobile/components/DailyPlanView.tsx`
- Create: `web/components/DailyPlanView.tsx`
- Modify: `shared/services/llm/service.ts`

**What to build:**

A "Plan My Day" feature that uses an LLM to suggest an optimal daily schedule based on:
- Today's tasks (due dates, priorities, estimated times)
- User's historical patterns (when they're most productive, typical session lengths)
- Available time (calendar events if synced)

**Step 1: Edge Function**

Create `supabase/functions/ai-daily-plan/index.ts` that:
- Fetches user's pending tasks, due dates, and historical completion patterns
- Sends to Groq/Gemini with a structured prompt
- Returns a suggested schedule: ordered task list with suggested start times and break slots
- Deducts from a separate `daily_plan_credits` system (or reuse AI credits)

**Step 2: Mobile UI**

A dedicated "Plan My Day" screen accessible from the home tab:
- Shows the AI-generated schedule as a timeline
- User can drag to reorder, dismiss suggestions, or accept the plan
- Accepting sets task order for the day
- Beautiful timeline UI with time blocks

**Step 3: Web UI**

Similar timeline view on the tasks page or as a modal.

**Step 4: Cost management**

- LLM calls have real cost (~$0.001-0.01 per call with Groq)
- Limit to 3 plans/day for pro users
- Cache the plan for the day (regenerate only on request)

**Step 5: Commit**

```bash
git commit -m "feat: add AI daily planner for pro users"
```

---

## Task 3: Focus / Pomodoro Timer (Pro-only)

**Files:**
- Create: `mobile/app/(screens)/focus-session.tsx`
- Create: `mobile/components/FocusTimer.tsx`
- Create: `mobile/hooks/useFocusTimer.ts`
- Create: `shared/constants/focusTimer.ts`
- Modify: `mobile/components/TaskTimerFloatingBar.tsx`

**What to build:**

A focus timer mode that layers on the existing time tracking system. When a user starts a task, they can optionally enter "focus mode" which provides:
- Pomodoro-style intervals (25 min work / 5 min break, configurable)
- Full-screen focus UI with large countdown timer
- Break reminders via local notifications
- Session stats (focus time, breaks taken, interruptions)
- Do Not Disturb integration (optional)

**Step 1: Define focus timer constants**

Create `shared/constants/focusTimer.ts`:

```ts
export const FOCUS_PRESETS = {
  pomodoro: { work: 25, shortBreak: 5, longBreak: 15, sessionsBeforeLong: 4 },
  deep: { work: 50, shortBreak: 10, longBreak: 20, sessionsBeforeLong: 3 },
  sprint: { work: 15, shortBreak: 3, longBreak: 10, sessionsBeforeLong: 6 },
} as const;
```

**Step 2: Focus timer hook**

Create `mobile/hooks/useFocusTimer.ts` that manages:
- Timer state (work/break/paused)
- Session counting
- Break notifications
- Integration with existing task start/pause actions

**Step 3: Focus session screen**

A full-screen immersive UI:
- Large circular countdown timer with accent color
- Task name prominent
- Minimal distractions (no nav, no tabs visible)
- "End Focus" button to return to normal mode
- Animated transitions between work/break

**Step 4: Floating bar integration**

When focus mode is active, the `TaskTimerFloatingBar` shows a compact focus indicator instead of the normal timer.

**Step 5: Break notifications**

Use existing `expo-notifications` infrastructure to schedule break start/end notifications.

**Step 6: Web equivalent (optional)**

A simpler focus mode on web — countdown timer overlay on the task detail page. Lower priority than mobile.

**Step 7: Commit**

```bash
git commit -m "feat(mobile): add focus/Pomodoro timer for pro users"
```

---

## Task 4: GitHub Integration (Pro-only, Developer Audience) — DEFERRED

> **PM Decision (2026-03-19):** Niche developer audience — validates poorly before knowing user demographics. Deprioritized indefinitely; revisit once analytics show meaningful developer adoption.

**Files:**
- Create: `supabase/functions/github-import/index.ts`
- Create: `supabase/migrations/YYYYMMDD_github_tokens.sql`
- Create: `mobile/app/(screens)/github-connect.tsx`
- Modify: `mobile/app/(tabs)/settings.tsx`

**What to build:**

Import GitHub issues as ScopedIn tasks. Targeted at the developer audience.

**Step 1: OAuth + token storage**

- GitHub OAuth flow (similar to Google Calendar)
- Store personal access token or OAuth token

**Step 2: Import flow**

- User selects a repo → see open issues
- Pick issues to import → create tasks with:
  - Name = issue title
  - Description = issue body (truncated)
  - Tag = repo name (auto-created)
  - Link back to GitHub issue in description

**Step 3: Sync options**

- One-time import (simpler, build first)
- Optional: periodic sync (import new issues, update status when closed)

**Step 4: Considerations**

- GitHub API rate limit: 5,000 requests/hr with OAuth token
- Only import open issues (closed = completed)
- Don't auto-complete tasks when issues close (user controls task lifecycle)

**Step 5: Commit**

```bash
git commit -m "feat: add GitHub issue import for pro users"
```

---

## Priority Order (updated 2026-03-19)

1. **Focus/Pomodoro Timer** — Medium effort, high perceived value, no external API dependency. Ship first.
2. **Google Calendar Sync** — High effort, very high value. The single feature most likely to drive upgrades. Ship second.
3. **AI Daily Planner** — High effort, high value. Natural paywall (LLM cost). Ship third.
4. **GitHub Integration** — **DEFERRED.** Niche developer audience; validate demand before investing.
