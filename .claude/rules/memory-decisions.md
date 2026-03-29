# Memory: Decisions

Past architectural and design decisions made in this project. Reference for consistency.

| Date | Decision | Rationale |
|------|----------|-----------|
| — | Monorepo with npm workspaces | Share hooks, types, and utils between mobile and web |
| — | `shared/hooks/` owns all Supabase queries | Keeps components free of data-fetching logic |
| — | `shared/utils/fetchCompletedTasksInRange.ts` as parameterized util (not hook) | Handles paginated year-view queries; no state needed |
| — | NativeWind for mobile, Tailwind v4 for web | Familiar API across platforms; no custom style system |
| — | Supabase RLS with correlated subquery form | `(SELECT auth.uid()) = user_id` avoids per-row function re-evaluation |
| — | Chunked SecureStore in mobile Supabase client | Android 2KB limit on SecureStore |
| — | FlatList for mobile lists, .map() for web | Platform APIs differ; no shared list component |
| — | Zod schemas in `shared/validation/` | Single source of truth for task form validation |
| 2026-03-01 | BetterStack error tracking via Sentry SDK (not actual Sentry) | BetterStack provides a Sentry-compatible DSN; use `eas env:create` to set EAS env vars (`eas secret:create` is deprecated) |
| 2026-03-01 | `web/lib/logger.ts` uses `@logtail/browser` for structured logs | Separate from error tracking; needs `NEXT_PUBLIC_BETTERSTACK_TOKEN` env var |
| 2026-03-01 | EAS workflow scoped to `mobile/**` path filter | Avoid triggering Android builds on web-only changes |
| 2026-03-09 | Supabase edge functions deploy automatically on merge — never deploy manually | CI/CD handles `supabase functions deploy`; no manual step needed |
| 2026-03-18 | Every new edge function must have an entry in `supabase/config.toml` | Without a `[functions.<name>]` entry, the Supabase GitHub integration does not auto-deploy the function to production. Set `verify_jwt = true` for user-facing functions, `verify_jwt = false` for external webhooks (e.g. RevenueCat). |
| 2026-03-05 | Local DB workflow: write migration file, then `supabase db reset` to apply locally. NEVER use `supabase db push` (pushes to remote). NEVER apply migrations to remote directly. | Cooper's explicit rule |
| 2026-03-06 | No Complete button in task view floating bar | Completion from task list (TaskCard) only; keeps floating bar focused on Start/Pause/Tracked |
| 2026-03-07 | Gemini model: `gemini-1.5-flash` (free tier) | `gemini-2.0-flash` requires billing; `gemini-2.5-flash-lite` doesn't reliably follow `responseSchema`; `gemini-1.5-flash` is free tier and handles structured output reliably |
| 2026-03-07 | Gemini system prompt via `config.systemInstruction`, not concatenated into `contents` | Model enforces brevity/format constraints only when passed as `systemInstruction` |
| 2026-03-09 | `analyze-tasks` edge function: `buildInsights()` is deterministic (pure math/string templates), but production output is LLM-generated | `buildInsights()` in `insights.ts` — pure function, no network call. In production (when `GROQ_API_KEY` is set), output is narrated by Groq via `runRecipe(narrateInsightsRecipe, ...)`. Groq failure falls back to deterministic strings. Local dev without `GROQ_API_KEY` shows raw deterministic output. `RATE_LIMITED`/`TIMEOUT` error codes removed. |
| 2026-03-22 | AI insights uses **staleness model** (no credits) — auto-regen after 24h, 1h manual cooldown | Credit system removed entirely. `regen_available_at` ISO timestamp injected into every response (transport-only, not stored in DB). Client derives `canRegen`; server backstop blocks force-regen within 1h window. Button disabled with countdown when cooling down. |
| 2026-03-07 | Shared error type `AIAnalysisErrorCode` in `shared/services/llm/service.ts` | Server returns `error_type` field; client maps to user-facing copy via `AI_ANALYSIS_ERROR_MESSAGES` |
| 2026-03-07 | Mobile toasts: `react-native-toast-message` with dark theme config in `mobile/components/ToastConfig.tsx` | Replaced `InAppNotificationContext`; foreground push notifications + AI errors both use `Toast.show()` |
| 2026-03-07 | Web toasts: `sonner` with `<Toaster theme="dark" position="top-right" duration={6000} closeButton />` in root layout | No shadcn setup; sonner is what shadcn uses under the hood anyway |
| 2026-03-07 | `shared/utils/aiPatterns.ts` mirrors Deno edge function outlier/pattern logic | Deno can't import from npm workspace; maintain both copies in sync |
| 2026-03-07 | Use SECURITY DEFINER RPC for any multi-step DB transaction | Avoids race conditions (double-spend, partial writes); use SELECT FOR UPDATE inside the function to serialize concurrent access; authenticated clients should not have direct UPDATE/INSERT on sensitive tables |
| 2026-03-08 | `category` field removed from `tasks` table | Deprecated; replaced by tags for classification. Migration `20260308000001_drop_category_column.sql` drops column from Supabase; SQLite migration in `getDb()` drops it from existing installs via `pragma_table_info` check. |
| 2026-03-08 | `getDb()` uses promise mutex (`_dbPromise`) to prevent concurrent `openDatabaseAsync` calls | Multiple concurrent callers before DB opened would each call `openDatabaseAsync`, invalidating prior native handles → `NullPointerException` on `prepareAsync` |
| 2026-03-08 | `useSyncStatus` reconnect guard uses `!== true` not `=== false` | On cold start with WiFi on, `isConnected` goes `null → true` (never passes through `false`); `=== false` guard misses this transition |
| 2026-03-08 | Sentry `debug: false` in mobile `_layout.tsx` (never `__DEV__`) | `debug: __DEV__` causes Sentry to log every captured event to Metro console — very noisy in development |
| 2026-03-08 | Offline-first mobile: SQLite writes first (`synced=0`), sync on reconnect/foreground/30s interval | `useSyncStatus` owns sync orchestration; `syncTasks` handles push+pull+merge; `bootstrapLocalDb` runs once on first launch |
| 2026-03-19 | Any component using `useSearchParams()` must be wrapped in `<Suspense>` at the page level | Next.js App Router requires it — build fails with "missing-suspense-with-csr-bailout" otherwise |
| 2026-03-19 | Never nest ternary expressions in JSX or logic | ESLint enforced (`no-nested-ternaries`); extract to helper functions, early returns, or `if`/`else` blocks instead |
| 2026-03-20 | Focus / Pomodoro implementation plan lives at `.claude/docs/plans/monetization/completed/2026-03-20-focus-pomodoro-plan.md` (completed folder) | Shipped; Pro-gated; shared phase math + mobile immersive screen + web task-detail panel; no new DB tables in v1 |
| 2026-03-28 | Focus mode open to free users; gated by `allFocusPresets` | `canFocusMode: true` for all tiers. Free: Pomodoro preset only (`allFocusPresets: false`); Sprint + Deep Work locked with "· Pro" label. Web: `FocusModePanel` accepts `allFocusPresets` prop. Mobile: locked presets navigate to upgrade screen. |
| 2026-03-19 | Monetization docs refocus: habit+insight shipped (focus, analytics, export, payments); next bets are **advanced recurrence** → **Google Calendar** → **AI Daily Planner**; themes/stat cards/GitHub remain deprioritized | See `.claude/docs/plans/monetization/2026-03-19-monetization-strategy.md` — value framed as session depth, data ownership, then ecosystem lock-in |
| 2026-03-20 | Goals CRUD moved from Settings to **Insights** (web + mobile); Settings links to Insights; free tier copy explains **1 active goal** vs Pro unlimited (`shared/constants/goalsUi.ts`) | Docs front door: `.claude/docs/README.md`; plans index slimmed to `plans/INDEX.md` |
| 2026-03-19 | AI LLM: **Groq** across all features | `analyze-tasks` already uses Groq: `buildInsights()` runs deterministically, then `runRecipe(narrateInsightsRecipe, ...)` narrates via Groq if `GROQ_API_KEY` is set (graceful fallback). All new AI features use Groq too. `GROQ_API_KEY` in `supabase/.env` and EAS secrets. No Gemini dependency remains. |
| 2026-03-25 | **Onboarding walkthrough** (coach marks / spotlight tour) — **not pursuing** | Implementation complications (overlay + target registration + navigation timing, maintenance cost). Plans marked in `.claude/docs/plans/INDEX.md`; design + implementation specs kept for reference only |
| 2026-03-27 | `canDocumentIngestion` on `getTierLimits()` — `true` for Pro only | Gates `DocIngestionModal` and the Import split-button in Add Task; free users see upgrade prompt. Edge function `extract-tasks` enforces tier server-side as well. |
| 2026-03-28 | Export open to free users; `maxExportDays: 30` limits date range | `canExport: true` for all tiers. Free: `maxExportDays: 30` — start date `min` clamped to 30 days ago, note shown with upgrade link. Pro: `maxExportDays: Infinity`. `aiCreditsPerWeek` removed — credit system was fully removed in March 2026 (dead code). |
| 2026-03-27 | `supabase/.env.example` checked into repo (previously gitignored) | Documents required edge function secrets (`GROQ_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_KEY`) for new contributors; actual `.env` remains gitignored. |
