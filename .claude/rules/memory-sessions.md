# Memory: Sessions

Rolling summary of recent work. Most recent first. Keep last ~10 sessions.

---

## 2026-03-08 — P1 quick fixes (PR #90)
- `view-task.tsx:276`: removed `numberOfLines={2}` — title now wraps fully on view screen; list view (`TaskCardHeader`) still truncates to 1 line
- `TasksListView.tsx`: extracted `renderItem` + `ItemSeparatorComponent` to `useCallback` — prevents FlatList re-rendering all items on parent state change
- `add-task.tsx` + `edit-task.tsx`: `underlineColorAndroid="transparent"` on all 6 duration `TextInput`s — suppresses Android focus highlight
- `mobile/lib/posthog.ts`: `disabled: !isPostHogConfigured || __DEV__` — no PostHog events in dev builds
- `web/lib/posthog.tsx`: `IS_PRODUCTION` guard at init, effect entry, and provider render — no PostHog in `npm run web:dev`
- `web/app/(app)/layout.tsx`: hamburger button wrapped in `sticky top-0 z-30 bg-background` div — always visible on Chrome mobile while scrolling
- `web/components/TaskFormFields.tsx`: `w-25` → `w-full min-w-0` on duration inputs — fixes horizontal scroll on mobile web task form
- `.envrc`: added `dotenv_if_exists "$REPO_ROOT/mobile/.env"` — `EXPO_PUBLIC_*` vars now load in all worktrees via direnv; no manual copying needed

## 2026-03-08 — P0 offline/UX critical fixes (3 PRs merged)
- PR #87 `fix/no-network-state`: offline auth guard + offline empty state
  - `AuthContext.tsx`: replaced async `onAuthStateChange` (race condition) with sync `isConnectedRef` via `NetInfo.addEventListener`; added `event !== 'SIGNED_OUT'` guard so explicit sign-outs work offline
  - `useNetworkState.ts`: added `NetInfo.fetch()` on mount to seed initial state
  - `index.tsx`: `onRefresh={isOffline ? undefined : handleRefresh}` — disables pull-to-refresh offline
  - `TasksListView.tsx`: `isOffline?: boolean` prop → "No connection" empty state
- PR #88 `fix/task-estimation-time`: estimation input defaults to 0, shows placeholder
  - `add-task.tsx` + `edit-task.tsx`: `expectedMins` default `'0'`, display mapping `value={expectedMins === '0' ? '' : expectedMins}`, fallbacks `|| 0`
  - `edit-task.tsx:319` was missing the display mapping that `add-task.tsx` already had
- PR #89 `fix/notifications-permission-state`: AppState re-checks on foreground; `Alert.alert()` replaces Toast+openSettings; `status === 'denied'` guard

## 2026-03-07 — AI analysis fix + shared error types + toasts
- Root cause of AI rambling: `gemini-2.5-flash-lite` was swapped in (commit `da6f23f`) and doesn't reliably follow `responseSchema` + complex prompts. Switched back to `gemini-2.0-flash`.
- System prompt must be passed via `config.systemInstruction`, not merged into `contents` — Gemini doesn't enforce brevity constraints unless passed as `systemInstruction`
- Added `maxOutputTokens: 1024` and `maxItems` on array fields in `responseSchema` to prevent runaway generation
- Shared error type system: `AIAnalysisErrorCode` + `AI_ANALYSIS_ERROR_MESSAGES` in `shared/services/llm/service.ts`; `analyzeTaskPerformance` now returns `{ data, errorCode }` instead of `AIAnalysis | null`
- Edge function returns `error_type` field on all error responses; client reads it from `error.context.json()` (Supabase `FunctionsHttpError` exposes raw Response on `.context`)
- Web toasts: `sonner` installed; `<Toaster theme="dark" position="top-right" duration={6000} closeButton />` in root layout; timer bar + brand color styling in `globals.css`; `toast.error()` in `AiInsights.tsx`
- Mobile toasts: `react-native-toast-message` installed; replaced `InAppNotificationContext` + `InAppNotificationToast` entirely — foreground push notifications now call `Toast.show()` directly in `_layout.tsx`; `mobile/components/ToastConfig.tsx` has dark-themed config matching app colors; shared error type `AIAnalysisErrorCode` + `AI_ANALYSIS_ERROR_MESSAGES` for consistent copy
- Curly/smart quotes (U+2018/U+2019) introduced by Claude edits cause `TS1127: Invalid character` — fix with `python3 -c "content.replace('\u2018', \"'\").replace('\u2019', \"'\")"`

## 2026-03-07 — AI insight rebuild (outlier detection + ratio patterns)
- `TASK_LIMIT` increased 10→50, `PROMPT_TASK_LIMIT=10`
- `detectOutliers`: flags `no_time_tracked` (null/0 seconds), `possible_timer_runaway` (>480min), `statistical_outlier` (>3x or <0.25x overall median ratio)
- `computeRatioPatterns`: median actual/expected ratio per tag/project/category; only surfaces >20% deviation; confidence low/medium/high at 2/3-4/5+ samples
- `RicherTaskData` updated: `cleanTasks`, `outliers`, `ratioPatterns`, `taskDataForPrompt` with explicit `ratio` field
- `fetchRicherTaskData`: accuracy computed from clean tasks only
- Prompts rewritten: data formatter role (not coach), mandatory `group/ratio/n` citation format, zero praise words
- `PromptContext` updated: `clean_task_count`, `total_task_count`, `outlier_count`, `outlier_summary`, `patterns_json`
- `shared/utils/aiPatterns.ts`: `SlimTask`-typed pure functions for testing (Deno can't import from workspace)
- 12 unit tests in `tests/unit/shared/services/llm/aiPatterns.test.ts`, all pass
- `npm run test:shared` is pre-existing broken (`-c shared` looks for config in `shared/`); use `npx vitest run tests/unit/shared/` directly

## 2026-03-06 — Milestone 1 (recurring + subtasks) verification + fixes
- Milestone 1 plan (2026-03-05-milestone-1-recurring-subtasks.md) tasks 1–10 were already implemented
- Fixed mobile FloatingBar maxWidth type: cast to `DimensionValue` for React Native ViewStyle
- Fixed formatDueUrgency time test: changed due date from 2024-01-18T12:00Z to 2024-01-17T18:00Z for timezone-stable "Due in 3 days" assertion
- Design decision: no Complete button in task view floating bar — completion from task list only
- Remaining: useViewTask.test.ts failures (supabase._chain.then mock) — pre-existing, not from milestone 1

## 2026-03-04 — OTA updates + force update modal
- Installed `expo-updates` (SDK 55 compatible version via `npx expo install`)
- `app.json`: added `runtimeVersion.policy: appVersion` and `updates.url` pointing to EAS project
- `eas.json`: added `channel: production` to production profile, `channel: preview` to preview profile
- `mobile/hooks/useOTAUpdate.ts`: checks for update on launch, sets status to `downloading` if found, calls `reloadAsync()` after fetch; no-ops in `__DEV__`
- `mobile/hooks/useForceUpdate.ts`: reads `android_min_version` from `app_config` Supabase table, compares against `Constants.expoConfig.version`; has `as any` cast until `generate-types` is run after migration
- `mobile/components/OTASplashOverlay.tsx`: full-screen teal overlay (matches splash), shows animated progress bar + "Installing update..." text only when `downloading`
- `mobile/components/ForceUpdateModal.tsx`: non-dismissible `Modal` with single "Update Now" button → opens Play Store URL
- `_layout.tsx`: OTA overlay shown on top of all providers, fades out (400ms) when OTA ready; `SplashScreen.hideAsync()` called on mount to hand off from native splash; ForceUpdateModal rendered in `RootLayoutNav`
- `supabase/migrations/20260304000001_create_app_config.sql`: `app_config` table with public read RLS, seeded with `android_min_version: 1.0.0`
- To force an app store update: bump `android_min_version` value in Supabase dashboard
- To publish OTA update: `eas update --channel production --message "..."`

## 2026-03-02 — Expo SDK 54 → 55 upgrade
- Upgraded expo to 55.0.4, expo-router to 55.0.3, react-native to 0.83.2, React to 19.2.0
- SDK 55 uses new versioning: expo packages now use SDK major (55.x.y, not 6.x.y)
- Installed babel-preset-expo@55, eslint-config-expo@55, @sentry/react-native@7.11.0
- Root overrides updated: react/react-dom 19.2.0, RN 0.83.2, reanimated 4.2.1, worklets 0.7.2, safe-area-context 5.6.2, screens 4.23.0
- app.json: removed `newArchEnabled` (now default), added `reactCompiler: true` to experiments
- Removed @babel/core from mobile devDeps (implicit); added react-native-svg (posthog peer dep)
- expo-doctor: 16/17 passing (1 false positive — app.config.js/app.json check)
- Root overrides critical: monorepo workspaces pull different versions; overrides enforce single canonical version

## 2026-03-01 — Supabase P0 debt fixes
- Created 3 migrations: `fix_rls_bare_auth_uid`, `add_check_constraints`, `daily_logs_trigger`
- `user_profiles`, `user_goals`, `goal_checkpoints`, `user_milestones` — policies used bare `auth.uid()`, now `(SELECT auth.uid())`
- `tasks` INSERT policy was missing `TO authenticated`
- CHECK constraints on `tasks.status/category/priority` added as `NOT VALID` — validate after confirming clean data
- `daily_logs` was never populated by the app; added trigger `trg_sync_daily_log` + `recalc_daily_log()` function that computes the row from tasks on INSERT/UPDATE/DELETE; accuracy formula mirrors `calculatePerTaskAccuracy()` in `shared/utils/accuracy.ts`
- Seed conflict bug: `daily_logs_seed.sql` used `ON CONFLICT (id) DO NOTHING` — trigger inserts rows with generated UUIDs first, then seed's explicit-UUID inserts collide on `(user_id, date)` unique constraint; fixed to `ON CONFLICT ON CONSTRAINT daily_logs_user_id_date_key DO NOTHING`

## 2026-03-01 — Production readiness: CI/CD, privacy links, observability
- Added privacy policy link (`Linking.openURL('https://scopedin.app/privacy')`) to sign-in and sign-up auth screens
- GitHub Actions CI disabled (branches: none) — not needed yet
- EAS Android build workflow at `mobile/.eas/workflows/build-android.yml` — next to `eas.json`, triggers on `mobile/**` pushes to `main`
- Observability stack: Sentry SDK (web + mobile) → BetterStack Sentry-compatible DSN; BetterStack gives a "Sentry DSN" that works with @sentry/nextjs and @sentry/react-native
- `NEXT_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_SENTRY_DSN` = BetterStack Sentry DSN (only env var needed at runtime; SENTRY_ORG/PROJECT/AUTH_TOKEN are optional, only for source map uploads)
- `web/lib/logger.ts` — `@logtail/browser` for structured log shipping; needs `NEXT_PUBLIC_BETTERSTACK_TOKEN`
- `mobile/lib/logger.ts` — `@logtail/js` for structured log shipping; needs `EXPO_PUBLIC_BETTERSTACK_TOKEN` (add via `eas env:create` — `eas secret:create` is deprecated)
- `withSentryConfig` wrapper added to `web/next.config.ts` (uses SENTRY_ORG/PROJECT env vars, optional)

---

## 2026-02-25 — TagChipPicker: fixed "New" button position
- Moved "+ New" button out of chip flow into a header row (label left, button right)
- Added optional `label` prop to `TagChipPicker` — when passed, component renders its own label + button row
- Falls back to inline button when `label` is omitted (backward-compatible)
- Updated both `add-task.tsx` and `edit-task.tsx` to pass `label="TAGS"`

## 2026-02-25 — Due date picker for mobile
- Replaced raw `TextInput` (YYYY-MM-DD) with native `DatePicker` component on add-task and edit-task screens
- New component: `mobile/components/DatePicker.tsx` — uses `@react-native-community/datetimepicker`
- Added `@react-native-community/datetimepicker` to `mobile/package.json` (needs `npm install` + `npx expo prebuild`)
- Styled to match existing form inputs (backgroundTertiary, border, 16px padding, rounded corners)
- Calendar icon, formatted display (e.g. "Mar 5, 2026"), clear button when date is set
- On Android: Material Design date picker dialog; on iOS: spinner (future-proofed)
