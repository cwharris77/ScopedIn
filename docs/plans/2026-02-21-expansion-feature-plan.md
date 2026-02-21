# ScopedIn Expansion Feature Plan

**Date:** 2026-02-21  
**Audience:** Developers, students, general productivity users  
**Status:** Refined — frontend/nav design locked per feedback (no new tabs, web–mobile parity)

---

## What Productivity Users Find Most Useful (Research Summary)

### General Users (2024–2025)

- **Simplicity over feature bloat** — 73% abandon new tools within 30 days; simple tools stick.
- **AI automation** — 60%+ of users prefer tools with AI; ~28% reduction in time spent on task management with smart automation.
- **Task capture from everywhere** — Email, calendar, communication tools.
- **Visual planning** — Kanban, timelines, flexible views.
- **Integrations** — Link with existing tools.
- **Customizability** — Adapt to different workflows.

### Developers

- **Context and information access** — #1 productivity leak (26% of lost time).
- **Approval bottlenecks** — Another 26% of lost time.
- **AI integration** — 62% use AI tools; 76% plan to; expect tangible time savings.
- **Automation** — Reduce repetitive tasks and manual work.

### Students

- **Academic calendars** — Sync with university schedules, Google Classroom.
- **Deadlines and reminders** — Assignment due dates, class times.
- **Task prioritization** — By deadline and importance.
- **Recurring tasks** — Weekly readings, habits, class schedules.
- **Cross-device sync** — Mobile, tablet, desktop.

---

## ScopedIn Today

| Capability       | Status |
|------------------|--------|
| Time tracking    | ✅ Strong |
| Estimation vs actual | ✅ Strong |
| AI scoping coach | ✅ Present (Gemini) |
| Projects, tags   | ✅ Present |
| Goals, milestones| ✅ Present |
| **Due dates**    | ❌ Missing |
| **Recurring tasks** | ❌ Missing |
| **Templates UI**  | ⚠️ Table exists, no UI |
| **Calendar view**| ❌ Missing |
| **Smart “focus today”** | ❌ Manual only |
| **Integrations** | ❌ None |

---

## Proposed Approaches

### Approach A: Due Dates + Daily Focus (High Impact, Broad Appeal)

**What:** Add optional `due_date` to tasks and a “Focus” or “Today” view that surfaces what matters most today (AI-enhanced or rule-based).

**Why it fits research:**

- Universal: students need assignment deadlines, devs need sprint dates, everyone has deadlines.
- “Smart prioritization” is a top requested feature.
- Complements existing AI — e.g., “suggest what to work on today” using due dates + priority + estimates.

**Implementation sketch:**

- Migration: `ALTER TABLE tasks ADD COLUMN due_date timestamptz`.
- New view: “Today” tab or section showing tasks due today (or overdue) + high-priority + in-progress.
- Optional: AI “focus suggestions” in the existing analysis flow.

**Trade-offs:** Medium effort (schema, UI, sorting). No recurring logic yet.

---

### Approach B: Templates + Recurring Tasks (Students & Routine Workers)

**What:** Ship the existing `templates` table as a UI (quick-add from template), then add `recurrence_rule` (e.g., weekly) so tasks can auto-create.

**Why it fits research:**

- Students: weekly readings, study sessions.
- Devs: standups, code reviews.
- General: habits, recurring chores.
- “Automation” and “reduce manual work” are key.

**Implementation sketch:**

- Templates UI: list templates, “Add task from template” (creates task, bumps `use_count`).
- Recurring: new `recurrence_rule` column (text or JSON: `{"frequency":"weekly","anchor":"monday"}`) and a cron/edge function to create instances.

**Trade-offs:** Higher complexity (recurrence rules, edge cases). Templates alone is a smaller first step.

---

### Approach C: In-App Week View (Visual Planners)

**What:** Add a week-at-a-glance view within Tasks showing ScopedIn tasks by `due_date` / `started_at` / `completed_at`. No external calendar sync.

**Why it fits research:**

- Students and planners want visual planning.
- Fits “visual project planning” and “flexible views.”
- Integrates well once `due_date` exists.

**Implementation sketch:**

- View mode within Tasks: [Today | All | Week].
- Lightweight week grid; data from existing `tasks` table only.
- No imports, no exports, no external APIs.

**Trade-offs:** Depends on `due_date` for full value. Higher UI effort. **External calendar/email integration** (Google Calendar sync, import/export) is a separate plan — field mapping and bidirectional sync are complex.

---

## Recommendation

**Lead with Approach A: Due Dates + Daily Focus.**

1. **Universal need** — Deadlines matter for students, devs, and general users.
2. **Low complexity** — Single column, clear UX, incremental.
3. **Amplifies existing AI** — “What should I focus on today?” fits the scoping coach.
4. **Foundation for B and C** — Recurring and calendar views both benefit from `due_date`.

**Phased path:**

- **Phase 1:** Add `due_date`, wire into task create/edit, add “Today” / “Focus” view.
- **Phase 2:** AI focus suggestions in analysis.
- **Phase 3:** Templates UI (existing table).
- **Phase 4:** Recurring tasks or in-app Week view (ScopedIn data only), depending on feedback.

---

## Frontend & Navigation Design

**Constraints:** No new bottom tabs; avoid crowding mobile; keep web and mobile in sync.

### Current Structure

| Mobile (4 tabs)       | Web (sidebar)          |
|----------------------|------------------------|
| Tasks                | Tasks (/)              |
| Manage (Projects+Tags)| Projects, Tags (split) |
| Insights             | Analytics              |
| Settings             | Settings               |

Mobile combines Projects+Tags in one "Manage" tab with a segment control. Web splits them into separate nav items.

### Design Decisions

**1. Web–mobile parity: combine Projects + Tags into "Manage" on web**

- Change web sidebar from 5 items to 4: **Tasks | Manage | Analytics | Settings**
- Add segment control (Projects | Tags) to a new `/(app)/manage/page.tsx`, mirroring mobile `(tabs)/projects.tsx`
- Remove separate `/projects` and `/tags` routes; redirect to `/manage` (or `/manage?segment=projects|tags`)
- Keeps platforms aligned and frees mental model for future features

**2. "Today" lives inside Tasks — no new tab**

- Add a compact **view segment** at top of Tasks screen: **[Today | All]**
- Same pattern as Manage's [Projects | Tags] — one row, minimal height
- **Today:** tasks due today, overdue, or in progress (rule-based for MVP)
- **All:** current full list (existing behavior)
- FilterBar (sort, project, tags) remains; applies within the active view (Today or All)

**3. Mobile: keep Tasks uncluttered**

- View segment sits above the FilterBar
- Match Manage's segment styling (already proven)
- No extra bottom sheets or modals for view switching
- Empty state for Today: "Nothing due today. Add a due date to prioritize."

**4. Future in-app Week view (optional, same plan)**

- When a week view is added: extend the view segment to **[Today | All | Week]**
- "Week" = 7-day grid of ScopedIn tasks only (by `due_date` / `started_at`)
- No external sync; uses existing task data. No new tab.

**5. Calendar/email integration — separate plan**

- **Out of scope** for this expansion. Will be a separate plan.
- Complexity: mapping external events → ScopedIn fields (name, estimate, project, etc.); mapping ScopedIn tasks → calendar events. Bidirectional sync adds schema and conflict-resolution work.

### Summary: Nav After Changes

| Mobile (4 tabs) | Web (sidebar) |
|-----------------|---------------|
| Tasks (Today / All) | Tasks (Today / All) |
| Manage (Projects / Tags) | Manage (Projects / Tags) |
| Insights            | Analytics     |
| Settings             | Settings     |

No new tabs. One fewer web nav item (Projects+Tags combined). Today is a filter, not a destination.

---

## Next Steps

1. **Pick a direction:** A, B, C, or a combination (e.g., A + B with templates first).
2. **Clarify scope:** MVP vs. full vision for the chosen approach.
3. **Write design doc:** `docs/plans/YYYY-MM-DD-<feature>-design.md` and get approval.
4. **Implementation plan:** Use `writing-plans` skill for task-by-task execution.

---

## One Clarifying Question

Before drafting the full design doc: **Which approach (or combination) do you want to pursue first?**  
If you pick A, do you want “Today” to be rule-based only (due date + priority), or should we include AI “focus suggestions” in MVP?
