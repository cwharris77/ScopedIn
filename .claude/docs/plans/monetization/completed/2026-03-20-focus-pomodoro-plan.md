# Focus / Pomodoro Mode — Implementation Plan

> **For agentic workers:** Use `superpowers:subagent-driven-development` or `superpowers:executing-plans` to implement task-by-task. Track progress with checkboxes (`- [ ]`).

**Goal:** Ship a **Pro-gated** focus / Pomodoro experience that users touch every session, closing the Pro value gap described in [2026-03-19-monetization-strategy.md](../2026-03-19-monetization-strategy.md).

**Status (2026-03-19):** **Shipped** — shared presets + tests, mobile `focus-session` screen, web `FocusModePanel`, tier `canFocusMode`, notifications. Remaining: optional QA checklist items (screenshots / device pass).

**Non-goal (v1):** GitHub integration, shareable stat cards, custom themes. **Defer:** OS “Do Not Disturb” automation (optional follow-up; permissions vary by platform).

---

## Strategy alignment

| Source | Decision |
|--------|----------|
| PM build sequence | Focus/Pomodoro is **priority #1** product feature after export + payments |
| Conversion principle | Free users should **feel** the rhythm (optional: show blurred/teaser UI); **starting a focus session** requires Pro |
| Parity | **Mobile first** (immersive full screen); **Web** ships same release with a **minimal** in-page focus panel (no separate route required in v1 if scope slips—then follow-up ticket) |

---

## Behavior & time model (canonical)

1. **Focus mode layers on existing task timing** — `start_task` / `pause_task` RPCs, `task_sessions`, and `actual_seconds` remain the source of truth.
2. **Work segment:** While in a **work** phase, the task should be **running** (same as today) so elapsed time accrues correctly.
3. **Break segment:** Entering **break** calls **`pauseTask`** for the bound task so break minutes are not billed to the task. Resuming work calls **`startTask`** again (respecting single-running-task rules).
4. **Countdown UI** is driven by a **client-side phase deadline** (`workEndsAt`, `breakEndsAt`) derived from preset minutes, not by recomputing from `actual_seconds` (avoids drift vs Pomodoro box).
5. **Leaving focus mode** explicitly: user ends session → ensure task is in a sane state (paused if they were on break, or leave running only if they confirm—**default:** pause task when exiting focus UI unless a “keep timer running” toggle exists; v1 can **always pause on exit** for predictability).

Document this model in a short `shared/utils/focusTimer/README`-style comment block or in `shared/utils/focusTimer/types.ts` so mobile/web stay aligned.

---

## Tier gating

| Tier | Behavior |
|------|----------|
| `pro` | Full focus mode |
| `free` | Show **Upgrade** entry point (same pattern as advanced analytics upsell); do not start Pomodoro phases |

**Files:**

- Modify: `shared/utils/tierGating.ts` — add `canFocusMode: boolean` (`true` for `pro`, `false` for `free`).
- Modify: `shared/constants/proFeatures.ts` — when feature ships, change **Focus / Pomodoro** line to drop `(coming soon)`; keep `web/.../proFeatures.ts` and `mobile/.../proFeatures.ts` platform extras empty unless a surface-specific bullet is needed.

---

## Shared layer

| File | Responsibility |
|------|----------------|
| `shared/constants/focusTimer.ts` | `FOCUS_PRESETS` (e.g. pomodoro / deep / sprint): `workMin`, `shortBreakMin`, `longBreakMin`, `sessionsBeforeLongBreak` |
| `shared/utils/focusTimer/` (or single module) | Pure helpers: `computePhaseEnd(startedAt, durationMs)`, `nextPhaseAfterWork(completedWorkSessions, preset)`, format helpers for countdown labels |
| `tests/unit/shared/utils/focusTimer/*.test.ts` | Tests for preset math and phase transitions (TDD) |

**No new Supabase tables in v1** unless you discover a hard requirement for analytics; PostHog events are enough for “focus session completed” funnels.

---

## Mobile

| File | Action |
|------|--------|
| `mobile/hooks/useFocusTimer.ts` | **CREATE** — state machine: `idle \| work \| break \| paused`; ties to `startTask` / `pauseTask` from `TasksContext` or passed callbacks |
| `mobile/app/(screens)/focus-session.tsx` | **CREATE** — full-screen layout: task title, large countdown, preset picker, skip break / end focus |
| `mobile/app/_layout.tsx` or group layout | **MODIFY** — register screen in stack; `focus-session` receives `taskId` via params |
| `mobile/app/(screens)/view-task.tsx` | **MODIFY** — “Focus mode” button → gated by `getTierLimits(tier).canFocusMode` → `router.push` with id |
| `mobile/components/TaskTimerFloatingBar.tsx` | **MODIFY (optional v1)** — when focus session active, show compact chip (“Focus · 12:03”) linking back to focus screen **or** hide bar on focus route only |
| `mobile/notifications` | **MODIFY** — schedule local notification for **break start** and **work resume** (reuse patterns from `useTaskNotifications`) |

**UX:** Follow [scopedin-brand-guidelines](/.agents/skills/scopedin-brand-guidelines/SKILL.md) + [building-native-ui](/.agents/skills/building-native-ui/SKILL.md). Large tap targets; clear **End focus** affordance.

---

## Web

| File | Action |
|------|--------|
| `web/components/ViewTaskContent.tsx` | **MODIFY** — Pro: “Focus mode” opens modal or sticky panel; reuse shared phase logic via hook `useFocusTimer` in `web/hooks/` (thin wrapper) **or** import shared state machine with React-agnostic core |
| `web/hooks/useFocusTimer.ts` | **CREATE** if not colocated — same callbacks into `useTasks` / `useViewTask` start+pause |
| Optional | `Page Visibility` / `document.hidden` — when tab backgrounded, avoid relying solely on `setInterval`; prefer `Date.now()` delta on tick (align with mobile AppState later if needed) |

**v1 web scope:** One preset default (Pomodoro) + optional preset dropdown **if** shared constants already define multiples (prefer parity with mobile).

---

## Analytics

Add PostHog events in `@shared/constants/posthog` (names TBD during impl), e.g.:

- `focus_session_started` — `{ preset_id, task_id }`
- `focus_session_completed` — `{ preset_id, work_segments_completed, task_id }`
- `focus_session_abandoned` — `{ phase, task_id }`

---

## QA / acceptance

- [ ] Pro user: start focus → work countdown runs → at zero, task pauses and break countdown runs → after break, work resumes with correct session count → long break after Nth work block per preset.
- [ ] Free user: sees upgrade path; cannot start phases.
- [ ] Single-running-task invariant preserved (starting another task while focus active: define behavior—**recommend:** end or pause focus when navigating away with a single confirmation).
- [ ] `npm run fix-all` + `npm test` + `npm run web:build` (if web touched) + `npm run mobile:typecheck`.

---

## Task breakdown (implementation order)

### Task 1: Shared constants + pure focus math (TDD)

- [x] Create `shared/constants/focusTimer.ts` with presets.
- [x] Create pure transition/time helpers + unit tests.
- [x] Export from `shared/constants/index.ts` / `shared/utils` as appropriate.

### Task 2: Tier flag + paywall copy prep

- [x] Add `canFocusMode` to `tierGating.ts`; use `getTierLimits` in UI gates.
- [x] Remove `(coming soon)` from Focus line in `PRO_FEATURES_BASE` when shipping (done with this implementation).

### Task 3: Mobile `useFocusTimer` + focus screen

- [x] Implement hook with start/pause integration (`shared/hooks/useFocusTimer.ts`).
- [x] Build `focus-session` screen + navigation from `view-task`.
- [x] Local notifications for break/work boundaries (where permitted).

### Task 4: Web focus UI on task detail

- [x] Entry CTA + modal/panel; wire hook; Pro gate.

### Task 5: Ship polish

- [x] PostHog events (`FOCUS_SESSION_STARTED` / `COMPLETED` / `ABANDONED`).
- [x] Remove `(coming soon)` from Focus line in `shared/constants/proFeatures.ts`.
- [ ] Screenshots / light QA on iOS + web.

---

## References

- Existing task timing: `mobile/components/TaskTimerFloatingBar.tsx`, `mobile/app/(screens)/view-task.tsx`, `web/components/ViewTaskContent.tsx`, `shared/hooks/useTasks.tsx`, Supabase `start_task` / `pause_task`.
- Phase 3 sketch: `../2026-03-15-phase3-big-ticket-features.md` (Task 3 — status **shipped** as of 2026-03-19).
