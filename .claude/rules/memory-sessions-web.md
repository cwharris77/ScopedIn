# Memory: Sessions — Web

Rolling summary of web (Next.js) work. Most recent first.

---

## 2026-03-29 — Support forms + API (web)

- **Public pages:** `/contact`, `/feedback` with **`SupportForm`** (RHF + Zod); **`POST /api/support-submission`** inserts into **`contact_submissions`** (service role). **`SettingsContent` Help** section: form links + mailto; **`Sidebar`:** Feedback form link + Email us.
- **`@shared/constants/support`:** `SUPPORT_SITE_ORIGIN`, `getSupportFormUrl`, `getFeedbackFormUrl`, **`getSupportSubmissionUrl`**, **`SUPPORT_SUBMISSION_API_PATH`** (plus existing mailto helpers).
- **Mobile native** calls the same API with **`Authorization: Bearer <access_token>`**; **`getUserFromRequest`** tries cookie session first, then JWT.
- **Middleware:** **`/api/support-submission`** added to **`publicPaths`** in `web/lib/supabase/middleware.ts`. The proxy only had cookie-based `getUser()`; mobile has no session cookies, so unauthenticated requests were redirected to `/about` before the route ran → mobile saw generic “Could not send”. Whitelisting lets the handler validate the Bearer JWT.

## 2026-03-29 — Shared support email on web

- **`@shared/constants/support`:** `SUPPORT_EMAIL` + `getSupportMailtoUrl` wired in `Sidebar`, `about`, `mobile`, `PaywallManageView`, `manage-subscription`, `DeleteAccountContent`, `account-deletion`, `privacy`, `terms` — no hardcoded `support@scopedin.app` / mailto in web TSX.

## 2026-03-27 — Document ingestion → task creation (AI Pro, web)

- **PR feedback (tembo):** `extract-tasks` validates `due_date` with `isValidYyyyMmDd()` (regex + real calendar date). Optional `today` in request body when valid; else UTC. **`extractTasks()`** sends `today: formatLocalCalendarYyyyMmDd()` so the model’s “today” matches the user’s local calendar. `DocIngestionModal` lint: no nested ternary, no unescaped apostrophe in copy.
- **`supabase/functions/extract-tasks/`** — new edge function; Pro tier check via JWT + `user_profiles`; calls Groq with `extractTasksRecipe`; returns `{ tasks: ExtractedTask[] }` or `{ error_type: 'UPGRADE_REQUIRED' }`. Registered in `supabase/config.toml` as `verify_jwt = true`.
- **`shared/services/llm/service.ts`** — added `ExtractedTask`, `ExtractTasksResult`, and `extractTasks()` function; `isUpgradeRequired` flag plumbed through on 403.
- **`shared/utils/tierGating.ts`** — `canDocumentIngestion: true` for Pro, `false` for free.
- **`web/components/DocIngestionModal.tsx`** — two-phase modal: upload/paste → AI extract (loading state) → review checklist → bulk create. File upload strips markdown bullet markers before sending. Design tokens used for priority colors, heading, char counter.
- **`web/components/TasksPageContent.tsx`** — Add Task button converted to split button; Import option appended (Pro only, gated by `canDocumentIngestion`); opens `DocIngestionModal`.
- **`supabase/.env.example`** — added to repo (previously gitignored); documents `GROQ_API_KEY` and `REVENUECAT_WEBHOOK_AUTH_KEY`.

## 2026-03-22 — AI insights: staleness model + 1h regen cooldown

- **Credit system removed entirely.** `formatCreditsResetDate` deleted, `consume_ai_credit_and_save` RPC calls removed, credit UI removed from `EditTaskContent`.
- **Staleness model:** `analyze-tasks` edge function auto-regens analysis after 24h (`STALE_AFTER_MS`). `regen_available_at` ISO timestamp computed server-side and injected into every response (transport-only, not stored in DB).
- **1h manual cooldown:** `MIN_FORCE_REGEN_MS = 3600000`. Client derives `canRegen` from `regen_available_at` via `useMemo`. Button disabled with "Available in Xm/Xh" countdown. Server backstop blocks force-regen within cooldown window.
- **`useAiInsights`:** exposes `canRegen` and `regenAvailableAt`; `AiInsightsCard` shows disabled state with tooltip and visible cooldown text.
- **`completion_notes` feedback toast** remnants removed from web.

## 2026-03-19 — Task form required/optional labeling (web)

- **`shared/constants/taskFormUi.ts`:** `TASK_FORM_WEB` copy aligned with Zod (`title` required; `dueDate` optional unless repeats).
- **`AddTaskModal` / `EditTaskContent`:** legend “* Required”; title label with visible `*` + `aria-required` / error `aria-describedby`; description “(optional)” on label + shared placeholder; due date uses shared strings + `aria-required` when repeats on; `noValidate` to rely on Zod.

## 2026-03-19 — Repeats gated on due date (web + mobile)

- `RecurrenceChipGroup` / `RecurrencePicker`: optional `dueDateReady`; when false, chips disabled + short hint; clearing due date clears recurrence via form handlers (no `useEffect` on web).
- `AddTaskModal` / `EditTaskContent`: `dueDate` via `useWatch`; `Controller` for due date `onChange` clears recurrence when emptied; edit screen `useMountEffect` sanitizes legacy “repeats without due date”; Clear due date button also clears recurrence.

## 2026-03-19 — Recurrence helper copy (`RecurrenceChipGroup`)

- Replaced vague “create a new one… next due date” text with explanation matching app behavior: new pending task on complete; next due date from **current** due date; no due date → new task has none.

## 2026-03-19 — Focus / Pomodoro on task detail (Pro)

- `web/components/FocusModePanel.tsx` — modal panel using shared `useFocusTimer`; `ViewTaskContent` Focus CTA + upgrade link for free; `useViewTask` exposes `startTask` / `pauseTask` for the panel.

## 2026-03-09 — Replace Gemini with deterministic buildInsights() (PR #95)
- `supabase/functions/analyze-tasks/insights.ts`: new `buildInsights()` — pure function, takes `RicherTaskData` + goals + milestones, returns `{ summary, insights, recommendations }` with no network call
- `index.ts`: removed ~200-line Gemini block (GoogleGenAI, AbortController, timeout, GEMINI_API_KEY check, `classifyGeminiError`, `salvageTruncatedJson`, prompt-building). Single `buildInsights()` call replaces it all. No-patterns short-circuit absorbed into `buildInsights()`.
- `data.ts`: removed `buildNoPatternsSummary` (absorbed into `buildInsights()`)
- `prompts.ts`: deleted
- `shared/services/llm/service.ts`: removed `RATE_LIMITED` and `TIMEOUT` from `AIAnalysisErrorCode`/`AI_ANALYSIS_ERROR_MESSAGES`; client-side timeout now maps to `SERVICE_UNAVAILABLE`
- Tests updated in `tests/unit/shared/services/llm/service.test.ts`
- Credit system unchanged — regen still costs 1 credit via `consume_ai_credit_and_save` RPC

## 2026-03-09 — Shared utils refactor PR 1 (PR #93, merged)
- `shared/utils/goals.ts`: `formatGoalLabel` extracted from duplicate mobile+web GoalCards
- `shared/utils/milestones.ts`: `formatMilestoneType` extracted from duplicate mobile+web MilestoneCallouts
- `shared/utils/allTimeStats.ts`: `getAllTimeStats` extracted from CollapsibleAllTimeStats (both platforms) + mobile analytics screen; 7 unit tests added (TDD)
- All consumers updated to import from shared; no behavior changes

## 2026-03-08 — Web: category chip removed from ViewTaskContent
- `web/components/ViewTaskContent.tsx`: removed `task.category` chip from meta row (column dropped)

## 2026-03-08 — P1 quick fixes (PR #90)
- `web/lib/posthog.tsx`: `IS_PRODUCTION` guard at init, effect entry, and provider render — no PostHog in dev
- `web/app/(app)/layout.tsx`: hamburger button wrapped in `sticky top-0 z-30 bg-background` div — stays visible on Chrome mobile while scrolling
- `web/components/TaskFormFields.tsx`: `w-25` → `w-full min-w-0` on duration inputs — fixes horizontal scroll on mobile web task form

## 2026-03-07 — Web toasts
- `sonner` installed; `<Toaster theme="dark" position="top-right" duration={6000} closeButton />` in root layout
- Timer bar + brand color styling in `globals.css`; `toast.error()` in `AiInsights.tsx`

## 2026-03-01 — Production readiness: privacy links, observability
- Privacy policy link (`Linking.openURL('https://scopedin.app/privacy')`) on auth screens
- `web/lib/logger.ts` — `@logtail/browser` for structured log shipping; needs `NEXT_PUBLIC_BETTERSTACK_TOKEN`
- `withSentryConfig` wrapper in `web/next.config.ts`; BetterStack Sentry-compatible DSN → `NEXT_PUBLIC_SENTRY_DSN`

## 2026-02-25 — TagChipPicker: fixed "New" button position
- Moved "+ New" button into header row (label left, button right)
- Optional `label` prop on `TagChipPicker`; falls back to inline button when omitted

## 2026-02-25 — Due date picker
- Web uses standard date input; mobile uses `@react-native-community/datetimepicker`
