# Memory: Sessions

Split by platform. Read the relevant file for context.

- **Mobile + Backend** → `memory-sessions-mobile.md`
- **Web (Next.js)** → `memory-sessions-web.md`

---

## Current branch
`cwharris77/fix-rpc-auth-bypass` — security fix: IDOR in SECURITY DEFINER RPCs

## 2026-04-14 — Security: RPC auth bypass fix
- **IDOR vulnerability:** `start_task`, `pause_task`, `complete_task` RPCs were SECURITY DEFINER but accepted client-controlled `p_user_id` instead of using `auth.uid()`. Any authenticated user could mutate another user's tasks if they knew the victim's UUID + task UUID.
- **Migration `20260414000001_fix_rpc_auth_bypass.sql`:** Drops old function signatures, recreates with `auth.uid()` internally. No `p_user_id` param on task RPCs. Credit RPCs (`consume_ai_credit_and_save`, `refresh_ai_credits_if_expired`) had `EXECUTE` revoked from `authenticated` — only service role can call them now.
- **Client updates:** `shared/hooks/useTasks.tsx` (3 callsites), `mobile/notifications/setup.ts` (1 callsite) — removed `p_user_id` from RPC args.
- **Types:** `supabase/database.types.ts` updated to match new signatures.
- **Tests:** 5 test assertions in `useTasks.test.tsx` updated; all 471 shared tests pass.

## 2026-03-29 — Support / contact / feedback plan doc
- Shipped spec: `.claude/docs/plans/infrastructure/completed/2026-03-29-support-contact-feedback.md`; indexed in `plans/INDEX.md`.

## 2026-03-29 — Office hours (/office-hours): capture path A → B
- Design doc (Builder mode): `~/.gstack/projects/cwharris77-ScopeIt/cwharris-main-design-20260329-180522.md` — build on doc-to-tasks; premises agreed; **Approach A** now, toward **B**; pipeline contract + Milestone 1 scaffolding for next implementation plan.

## 2026-03-25 — Onboarding walkthrough shelved
- Marked **not pursuing**: `.claude/docs/plans/ux/2026-03-14-onboarding-design.md`, `2026-03-14-onboarding-plan.md`; index + infra plan reference + `memory-decisions.md` updated.

## 2026-03-19 — Task form validation: submit-area error summary
- **Pattern** (ui-ux-pro-max / WCAG-style): error summary near primary submit on long scrolled forms — `TASK_FORM_WEB.errorSummaryHeading`, shared `listTaskFormErrors` + labels in `shared/utils/taskFormErrors.ts`.
- **Web:** `TaskFormErrorSummary` above Create/Save; tappable rows scroll + focus field; `estimatedDurationSectionId` on `TaskFormFields` for duration anchor.
- **Mobile:** `TaskFormErrorSummary` component + `ScrollView` scroll + focus title/hours; `accessibilityLiveRegion` + `accessibilityRole="alert"`.

## 2026-03-20 — Goals removed from Settings
- Web `SettingsContent.tsx` and mobile `settings.tsx`: no Goals section or Insights pointer; removed `settingsPointer` / `settingsLink*` from `GOALS_UI_COPY`.

## 2026-03-20 — Goals plan doc
- Draft **goals UI & types** plan + open questions: `.claude/docs/plans/tasks/2026-03-20-goals-ui-and-types-plan.md`; indexed in `plans/INDEX.md`.

## 2026-03-19 — Goals: hours + scope
- New goal type **`hours`** (weekly sum of `actual_seconds`); checkpoints + milestones (`first_Xh_week`, decimals as `XpY`); **`estimateHoursGoalProgress`** for insights copy; migration `20260319181500_user_goals_type_hours.sql`.
- **Project/tag scope** on add-goal (web selects, mobile scope modal); duplicate goals allowed per (type, project_id, tag_id). Shared helpers in `shared/utils/goals.ts`; `useGoals.addGoal` persists `project_id` / `tag_id`.

## 2026-03-20 — Goals on Insights + docs hub
- Goals management merged into **`GoalCards`** (web + mobile) on Insights — one card with progress + compact add row; Settings → pointer only. `GOALS_UI_COPY` in `shared/constants/goalsUi.ts`. `.claude/docs/README.md` + `plans/INDEX.md`.

## 2026-03-19 — Edge functions: anon Bearer vs session
- **AuthSessionMissingError** on `analyze-tasks` (local): supabase-js sends `Authorization: Bearer <anon_key>` when there is no user session (`_getAccessToken` fallback). Calling `auth.getUser(anonKey)` throws — fixed by **`_shared/auth.ts`** (`extractBearerToken`, `isAnonKeyToken`) and early 401 with “sign in required” in `analyze-tasks`, `suggest-task`, `delete-account`.

## 2026-03-19 — Monetization docs + strategy refocus
- Updated `.claude/docs/plans/monetization/*.md` to match shipped code; **shipped** plans live under `monetization/completed/` (phase 1, CSV export, subscription UI, focus). Active: strategy, phase 2, phase 3.
- Strategy refocus: three value layers (habit / insight / ecosystem lock-in), next engineering bets = advanced recurrence → calendar → AI planner.

# currentDate
Today's date is 2026-03-19.
