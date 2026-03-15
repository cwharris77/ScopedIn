# Stack Gap Analysis — ScopedIn

Date: 2026-03-14
Scope: Full monorepo (mobile, web, shared, supabase)

---

## P0 — Broken / Will Cause Silent Failures

### 1. CI is fully disabled
**File:** `.github/workflows/ci.yml:5,7`
Both the `push` and `pull_request` triggers are set to `branches: ["none"]`. No lint, type-check, or test runs automatically. This means regressions ship to `main` undetected.
**Fix:** Restore `branches: ["main"]` and `branches: ["main"]` (or `["**"]` for PRs).

### 2. Auto-tag workflow reads a file that does not exist
**File:** `.github/workflows/auto-tag.yml:18` reads `mobile/app.json`. The project uses `mobile/app.config.js` (dynamic config), so `app.json` does not exist. The workflow silently emits no tag, meaning the EAS build never triggers on version bumps.
**Fix:** Either generate `app.json` via `expo export:embed` in CI, or rewrite the step to parse `app.config.js`.

### 3. Architecture doc claims wrong EAS build trigger
**File:** `.claude/rules/architecture.md:82` says the EAS build triggers on `mobile/**` pushes to `main`. The actual trigger is `tags: ['v*']`. This is not a code bug, but it is a false mental model that could cause developers to wait for builds that never start.
**Fix:** Update the architecture doc.

---

## P1 — High Impact Gaps

### 4. Web typecheck excluded from CI
**File:** `.github/workflows/ci.yml` — `npm run mobile:typecheck` is present but `npm run web:typecheck` is not. TypeScript errors in `web/` go undetected until a developer runs it locally.
**Fix:** Add `npm run web:typecheck` to the CI job.

### 5. Offline sync covers only `tasks` — tags, projects, and task_tags are online-only
**Files:** `mobile/lib/db.ts`, `mobile/services/sync/service.ts`
The local SQLite schema only contains a `tasks` table. Tags, projects, and task_tags are fetched from Supabase directly via `useTags`, `useProjects`, and `useTaskTags` (all from `@shared/hooks`). When offline:
- The task list renders correctly (from SQLite).
- Tag chips on task cards show nothing (empty array from the hook).
- Creating a task cannot assign a tag or project.
- The projects/manage tab shows nothing.

No offline guard exists on `mobile/app/(tabs)/projects.tsx`. This is a visible data gap for an offline-first app.
**Fix (short-term):** Add an offline empty state to the projects tab. **Fix (long-term):** Add `tags`, `projects`, and `task_tags` tables to SQLite and include them in the sync loop.

### 6. `task_sessions` table not in SQLite — timer session history invisible offline
**File:** `mobile/lib/db.ts`
`task_sessions` records every start/stop interval for a task. These are stored only in Supabase. The mobile timer works (start/pause/complete accumulate into `actual_seconds` on the local task row), but session granularity is lost when offline and the history view on a task shows nothing until sync completes.
**Fix:** Either sync `task_sessions` to SQLite or accept the trade-off and add a UI notice that session history requires a connection.

### 7. `console.log` / `console.error` in production sync code instead of structured logger
**Files:** `mobile/services/sync/service.ts:45,53,59,74`
The shared `logger` is fully wired in `_layout.tsx` (Sentry + Logtail reporters attached). The sync service bypasses it entirely and writes raw `console.log`/`console.error` lines that are invisible to BetterStack in production.
**Fix:** Replace the four `console.*` calls with `logger.info` / `logger.error` from `@shared/utils`.

### 8. Tech debt: `AddTaskModal` and `EditTaskContent` fetch tags and projects independently
**Files:** `web/components/AddTaskModal.tsx:36`, `web/components/EditTaskContent.tsx:64`
Both components issue their own Supabase queries for tags and projects, duplicating data already held by `useTags()` and `useProjects()` in the parent context. This causes extra round trips and can produce stale-data divergence.
**Fix:** Pass tags and projects as props from the parent or consume the shared hooks.

### 9. No Content-Security-Policy header on the web app
**File:** `web/next.config.ts`
`X-Frame-Options`, `X-Content-Type-Options`, `HSTS`, `Referrer-Policy`, and `Permissions-Policy` are all set. CSP is absent. For an authenticated app that stores JWTs in cookies, a CSP is the primary XSS mitigation.
**Fix:** Add a `Content-Security-Policy` header. Start with a permissive policy and tighten iteratively.

---

## P2 — Medium Priority

### 10. No monetization mechanism for the `pro` tier
**Files:** `supabase/migrations/20260215200000_create_user_profiles.sql`, `supabase/functions/suggest-task/index.ts`
`user_profiles.tier` exists (`free` / `pro`), rate limits branch on it, and `pro` gets unlimited AI suggestions. But there is no Stripe integration, no in-app purchase hook, and no UI surface to upgrade. The `pro` tier can only be assigned manually via the Supabase dashboard.
**Gap:** The monetization model is defined in the DB schema but has no purchase flow.

### 11. `useForceUpdate` is Android-only — iOS path is a TODO
**File:** `mobile/hooks/useForceUpdate.ts:8-9`
A comment marks the iOS App Store URL logic as a TODO gated on having an Apple Developer account. The hook opens the Play Store URL unconditionally. When iOS support is added, this will silently send iOS users to the wrong URL.
**Fix:** Add a `Platform.OS` guard now with a no-op for iOS, so the path is explicit rather than accidentally correct.

### 12. `as any` cast in `useForceUpdate` for `app_config` table
**File:** `mobile/hooks/useForceUpdate.ts:30`
The comment says to remove the `as any` cast once `app_config` is in the generated types. `app_config` is present in `supabase/database.types.ts` (it was added), so the cast is stale.
**Fix:** Run `npm run generate-types` and remove the cast.

### 13. Integration tests are not wired to any CI or local test command
**Files:** `tests/integration/migrations/`
Three integration test files test RLS policies, check constraints, and the daily-logs trigger. They require a running local Supabase instance and are not referenced in `package.json` scripts or CI. They can only be run manually with a direct `vitest` path invocation.
**Fix:** Add an `npm run test:integration` script and document the prerequisite (`supabase start`). Optionally add a separate CI job with a Supabase service container.

### 14. E2E test coverage is minimal — only three smoke tests
**File:** `tests/e2e/happy-path.spec.ts`
The single e2e spec checks that unauthenticated users see `/about`, `/login` is accessible, and `/signup` is accessible. No authenticated flows (task CRUD, timer, analytics) are covered.
**Gap:** Happy path tests for core task lifecycle are missing.

### 15. Shared `aiPatterns.ts` is manually kept in sync with Deno edge function logic
**Files:** `shared/utils/aiPatterns.ts`, `supabase/functions/analyze-tasks/insights.ts`
The decision log records this as intentional (Deno can't import from npm workspace), but there is no automated check that the two copies stay in sync. A change to one without the other will silently diverge the mobile/web analytics display from what the edge function computes.
**Fix:** Add a comment block with a checksum or a test that imports both and asserts equal output on a known fixture.

### 16. Seed configuration is stale — newer tables have no seed data
**File:** `supabase/config.toml`
The seed list includes `task_analyses`, `task_tags`, etc., but none of the tables added since March 2026 are seeded: `task_sessions`, `subtasks`, `ai_insights_credits`, `app_config`, `suggestion_requests`. Local development starts with no seed data for these tables, which makes testing their UI surfaces harder.
**Fix:** Add minimal seed files for the missing tables and register them in `config.toml`.

---

## P3 — Low Priority / Cleanup

### 17. `TaskWidget.tsx` has ~10 `as any` casts on style props
**File:** `mobile/widgets/TaskWidget.tsx:48,59,71,74,76,85,98,105,112,119`
`react-native-android-widget` types are incomplete, so style objects require casts. Not a runtime issue. If the library ships better types, the casts can be removed.

### 18. Legacy `Animated` API in mobile (Reanimated v4 already installed)
**Files:** `mobile/components/OTASplashOverlay.tsx`, `mobile/components/PriorityPicker.tsx`, `mobile/components/SegmentPicker.tsx`
`react-native-reanimated ~4.2.1` is installed but unused. These components still use the JS-thread `Animated` API. Low risk because animations are simple and use `useNativeDriver: true`.

### 19. `FlatList` used instead of `FlashList` for the task list
**File:** `mobile/components/TasksListView.tsx`
Fine for current data volumes (~100 tasks). `@shopify/flash-list` would provide windowing gains if the list grows. Deferred until list sizes justify the dependency.

### 20. Web build uses `--webpack` flag explicitly
**File:** `web/package.json:6` — `"build": "next build --webpack"`
Turbopack is configured in `next.config.ts` for dev but the production build forces webpack. This is likely intentional (Turbopack prod builds were unstable when this was set), but should be re-evaluated as Turbopack stabilizes in Next.js 16.

---

## Summary Table

| # | Area | Severity | Effort |
|---|------|----------|--------|
| 1 | CI disabled | P0 | Low |
| 2 | Auto-tag reads missing file | P0 | Low |
| 3 | Architecture doc wrong | P0 | Trivial |
| 4 | Web typecheck not in CI | P1 | Trivial |
| 5 | Offline: tags/projects/task_tags missing from SQLite | P1 | High |
| 6 | Offline: task_sessions not in SQLite | P1 | Medium |
| 7 | Sync service uses console.* not logger | P1 | Low |
| 8 | AddTaskModal/EditTaskContent duplicate data fetches | P1 | Low |
| 9 | No CSP header | P1 | Low |
| 10 | Pro tier has no purchase flow | P2 | High |
| 11 | iOS force-update path is a TODO | P2 | Low |
| 12 | Stale `as any` cast in useForceUpdate | P2 | Trivial |
| 13 | Integration tests not wired to scripts/CI | P2 | Low |
| 14 | E2E tests are three smoke tests only | P2 | High |
| 15 | aiPatterns.ts dual-copy has no sync check | P2 | Low |
| 16 | Seed config stale for new tables | P2 | Low |
| 17 | Widget as-any casts | P3 | Low |
| 18 | Legacy Animated API | P3 | Medium |
| 19 | FlatList vs FlashList | P3 | Medium |
| 20 | Production build locked to webpack | P3 | Low |
