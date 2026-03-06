# Growth Roadmap Design

**Date:** 2026-03-05
**Goal:** Grow user base targeting students and developers

## Context

ScopedIn's core differentiator is time tracking + accuracy analytics. The roadmap builds on this foundation to reduce churn, create viral moments, and attract users from developer and student communities through integrations.

Calendar sync is already planned separately and slots into Milestone 3.

Notifications, nudging, and the Android home screen widget are already fully designed in `2026-03-05-nudging-widget-notifications-design.md`.

---

## Milestone 1 — Core Retention + App Rebuild

**Why first:** Table-stakes missing features that cause churn before word-of-mouth can work. Bundled with the notifications/widget work because all require native dependencies and a Play Store rebuild — minimizing submission cycles.

### Recurring Tasks
Allow tasks to repeat on a schedule (daily, weekly, monthly, or custom). When a recurring task is completed, the next instance is automatically created with the same title, estimate, project, tags, and priority. Due date advances by the recurrence interval.

### Subtasks / Checklists
Add an ordered checklist to any task. Each item is a short text entry with a checkbox. Task completion can optionally require all subtasks to be checked first (user preference). Subtask progress shown on the task card (e.g., "3/5").

### Notifications (already designed)
- Long-running task alert: fires at 1.25x estimated duration (fallback: 2hr) with Pause / Keep Going actions
- Due-date nudge: 9am day-of for tasks due today
- Idle nudge: 10am / 2pm if nothing has been tracked today

### Android Home Screen Widget (already designed)
Shows active task name + elapsed time. Pause / Complete / Open App buttons. Built with `react-native-android-widget`.

---

## Milestone 2 — Viral Growth

**Why second:** Once the core experience is solid enough to retain users, these features create sharing moments that drive organic acquisition.

### Shareable Stat Cards
A weekly "recap card" — generated image showing hours tracked, tasks completed, accuracy score, top project. Users can share to Twitter/LinkedIn/TikTok. Generated client-side (canvas or server-side via edge function). This is the Spotify Wrapped mechanic for productivity.

### Streaks & Achievements
- Daily streak: increments when at least one task is tracked per day; resets on a missed day
- Milestone achievements: first task, 7-day streak, 100 tasks completed, first 90%+ accuracy week, etc.
- Streak shown on home screen; achievements accessible from profile/settings
- Pushes a notification on streak milestones (leverages Milestone 1 notification infrastructure)

---

## Milestone 3 — Integration Hooks

**Why third:** Integrations attract users from specific communities by embedding ScopedIn into workflows they already use. Reduces switching cost and drives word-of-mouth within those communities.

### Google Calendar Sync (already planned)
Two-way sync: tasks with due dates appear as calendar events; calendar events can be imported as tasks.

### GitHub Integration
- Import GitHub issues and PRs as tasks (OAuth, read issues/pull-requests scope)
- Optional: auto-complete the linked task when a PR is merged (webhook or polling)
- Targets developer audience directly; strong differentiator

### Notion Import
- One-click import of a Notion database as tasks (OAuth, read database items scope)
- Maps Notion properties to ScopedIn fields (title, due date, priority, project)
- Reduces switching cost for students who organize schoolwork in Notion

---

## Milestone 4 — AI Differentiation

**Why last:** Requires sufficient user data to be meaningful, and depends on the accuracy infrastructure built in earlier milestones. These are retention and differentiation features once the user base is established.

### AI Daily Planning
Given the user's open tasks, due dates, and time estimates, Gemini suggests a prioritized list of what to work on today. Accounts for due urgency and estimated effort. Surfaces via a "Plan my day" button on the home screen.

### Estimation Coaching
Analyze historical accuracy data to surface personalized patterns: "You tend to underestimate tasks tagged #dev by 35%." Shown in the analytics tab. Requires ~3 months of data to be statistically meaningful.

---

## Open Questions

- Recurring tasks: should the next instance create immediately on completion, or at the start of the next interval (e.g., midnight)?
- Subtasks: should incomplete subtasks block task completion, or just show a warning?
- Shareable stat cards: generate client-side (simpler, no server cost) or server-side (better image quality, easier to share as a URL)?
- GitHub integration: polling vs. webhooks for PR merge detection?
- Streaks: what timezone anchors the streak day boundary?
