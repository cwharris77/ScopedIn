# Memory: Sessions — Mobile & Backend

Rolling summary of mobile (Expo/React Native) and Supabase/edge function work. Most recent first.

---

## 2026-03-29 — Support: in-app form + email (mobile)

- **Settings → Help:** **Contact support** / **Send feedback** open **`SupportInAppModal`**: in-app message + optional email (guests); **`POST`** to `getMobileSupportSubmissionUrl()` (`EXPO_PUBLIC_WEB_APP_URL` or production) with **`Authorization: Bearer`**; **Use email app instead** → mailto. Web forms unchanged at `/contact` / `/feedback`.

## 2026-03-29 — Advanced analytics: Time by Tag (mobile)

- **Parity with web:** `AdvancedAnalytics` now calls `buildTimeEntriesByTag` and renders **`TimeByTagSection`** after **Time by Project** (`TimeDistributionSection`). Shared util already existed; web had `TimeByTagChart`; mobile had only project time distribution.

## 2026-03-19 — Task form required/optional labeling (mobile)

- **`TASK_FORM_MOBILE`** from `shared/constants/taskFormUi.ts`; `add-task` / `edit-task`: legend, `TITLE *`, `DESCRIPTION (OPTIONAL)`, shared description placeholder; due date labels unchanged behavior, now from constants; a11y labels note required/optional on title/description.

## 2026-03-19 — Repeats gated on due date

- `RecurrencePicker`: `dueDateReady` disables chips + hint; `add-task` / `edit-task` pass `Boolean(dueDate.trim())`; `DatePicker` `onChange` clears recurrence when due date cleared; edit screen `useMountEffect` clears repeats if no due date on load (legacy data).

## 2026-03-19 — Recurrence helper copy

- **`RecurrencePicker`:** Single hint when any repeat is selected — completion adds a pending copy with same details; next due date is computed from the task’s **current** due date (not completion time); no due date → new task has none. Removed duplicate helpers from add-task / edit-task screens.

## 2026-03-19 — View task: “reload” when starting timer

- **Bug:** Tapping Start on the task detail screen replaced the whole screen with the global tasks `ActivityIndicator` (felt like a full reload).
- **Cause:** `loadFromDb` always did `setLoading(true)` before reading SQLite. Background refreshes—notably `useSyncStatus` `onSyncComplete` wired to `refetchTasks()` after every sync—forced global `tasksLoading` even though tasks were already loaded.
- **Fix:** `mobile/hooks/useTasks.ts` — `loadFromDb(silent?: boolean)` skips toggling `loading` when `silent` is true; `mobile/app/_layout.tsx` — `onSyncComplete: () => void refetchTasks(true)`. Subtask flows already passed `refetchTasks(true)`; that now actually preserves the UI.

## 2026-03-19 — Export panel width (Settings + Analytics)

- **Bug:** `ExportTasksPanel` used `marginHorizontal: 16` on the card while Settings `ScrollView` already had `padding: 16`, so the export block was narrower than other settings cards.
- **Fix:** `mobile/components/ExportTasksPanel.tsx` — drop horizontal margin, use `alignSelf: 'stretch'` + `width: '100%'`. `mobile/app/(tabs)/analytics.tsx` — wrap panel in `styles.sectionRow` so Insights keeps the same 16px inset as other rows.

## 2026-03-19 — Settings: hide Upgrade card for Pro

- **Bug:** Mobile Settings always showed the “Upgrade to Pro” card; web only shows it when `tier === 'free'`. Pro users (e.g. seeded `alice@test.com`) still saw the upsell.
- **Fix:** `mobile/app/(tabs)/settings.tsx` — render the card only when `!profileLoading && tier === 'free'` so tier comes from `user_profiles` after fetch and matches web.

## 2026-03-19 — Focus timer: phase-end sound

- **Behavior:** On automatic work↔break boundary, `useFocusTimer` calls optional `onPhaseBoundaryAlert`. Native: `playFocusPhaseBoundaryAlert()` schedules an immediate local notification with `sound: 'default'` and `data.type === focus_boundary_chime`; `setupNotificationHandler` plays sound only (no banner). Scheduled phase notifications use `sound: 'default'` for background; in the foreground handler, `data.type === 'focus'` notifications are fully suppressed so the chime hook does not double-play. Web: `playFocusBoundaryWebAlert()` uses a short Web Audio sine beep (no OS timer API in browsers).

## 2026-03-19 — useFocusTimer: max update depth (active session)

- **Bug:** React Native logged “Maximum update depth exceeded” after starting a focus session. Root cause: default `getNow = () => Date.now()` created a **new function every render**; it was listed in `useEffect` deps, so the UI tick effect re-ran every render and called `setUiNow` → infinite loop whenever `phase !== 'idle'`.
- **Fix:** `shared/hooks/useFocusTimer.ts` — `getNow: getNowOption` + `const getNow = getNowOption ?? Date.now` so the default is the stable `Date.now` reference.

## 2026-03-19 — Focus / Pomodoro (Pro)

- **Shared:** `shared/constants/focusTimer.ts` presets; `shared/utils/focusTimer/` pure helpers + canonical timing model in `types.ts`; `shared/hooks/useFocusTimer.ts` (work = `startTask`, break = `pauseTask`, client `phaseEndsAt` countdown); PostHog `FOCUS_SESSION_*` events; `canFocusMode` in `tierGating`; `PRO_FEATURES_BASE` Focus line shipped (no “coming soon”).
- **Mobile:** `app/(screens)/focus-session.tsx` full-screen UI; `hooks/focusNotifications.ts` for phase-boundary local notifications; `view-task` Focus CTA (Pro vs upgrade); stack screen registration; `view-task.test.tsx` mocks `useProfile`.
- **Tests:** `tests/unit/shared/utils/focusTimer/focusTimer.test.ts` for preset/long-break math and countdown formatting.

## 2026-03-08 — Offline-first sync fixes + category removal (PR #91)

**SQLite / sync bugs:**
- `mobile/lib/db.ts`: `getDb()` had a promise race condition — concurrent callers all saw `_db === null` and called `openDatabaseAsync` multiple times, invalidating prior native handles → `NativeDatabase.prepareAsync NullPointerException`. Fixed with `_dbPromise` mutex: first caller creates the promise, all concurrent callers await the same one.
- `useSyncStatus.ts`: bootstrap effect only depended on `session?.user.id` — if session resolved before NetInfo, `isConnected` was still `null` and effect exited early. Fixed by adding `isConnected` + `bootstrapAndSync` to deps.
- `useSyncStatus.ts`: reconnect guard used `prevConnected.current === false` — misses `null → true` transition (cold start with WiFi on). Fixed to `!== true`.
- `syncTasks`: push/pull errors were silently swallowed. Now throws so `useSyncStatus` can surface `syncError`.
- `bootstrapLocalDb`: silently returned on fetch error. Now throws.
- Root cause of tasks not syncing: `category` column is `NOT NULL` in Supabase but SQLite stored `null` → upsert rejected with `23502`.

**Category field removal:**
- `category` was deprecated. Removed from: SQLite schema (`db.ts`), `useTasks.ts` INSERT, `view-task.tsx` chip, `shared/constants/tasks.ts` (CATEGORIES/Category/CATEGORY_ALL), `aiPatterns.ts` grouping, `analyze-tasks/data.ts` + `goals.ts`, Supabase migration `20260308000001_drop_category_column.sql`, seed file, and all tests.
- SQLite migration: `getDb()` checks `pragma_table_info` and runs `ALTER TABLE tasks DROP COLUMN category` on existing installs.

**SecureStore fixes (CodeRabbit):**
- `getItem`: was silently skipping null chunks (partial write) and returning truncated data. Now returns `null` if any chunk is missing.
- `removeItem`: was not deleting plain key in the chunked path. Now always deletes plain key first.
- `useTasks.ts`: `due_date` recurrence parsing now strips `T` suffix before splitting on `-`.

**Tests:**
- Added `tests/unit/mobile/hooks/useSyncStatus.test.ts` — 16 tests covering bootstrap, reconnect (null→true), foreground sync, 30s interval, reentrancy guard, syncing/lastSyncedAt/syncError return values.
- Pre-existing failures in `view-task.test.tsx` (7 tests) — unrelated to this PR.

**Sentry:**
- `_layout.tsx`: `debug: __DEV__` → `debug: false` — stops Sentry from printing every captured event to Metro console.

## 2026-03-08 — P1 quick fixes (PR #90)
- `view-task.tsx:276`: removed `numberOfLines={2}` — title now wraps fully on view screen
- `TasksListView.tsx`: extracted `renderItem` + `ItemSeparatorComponent` to `useCallback` — prevents FlatList re-rendering all items on parent state change
- `add-task.tsx` + `edit-task.tsx`: `underlineColorAndroid="transparent"` on all 6 duration `TextInput`s — suppresses Android focus highlight
- `mobile/lib/posthog.ts`: `disabled: !isPostHogConfigured || __DEV__` — no PostHog events in dev builds

## 2026-03-08 — P0 offline/UX critical fixes (PRs #87–89)
- PR #87: offline auth guard + offline empty state
  - `AuthContext.tsx`: replaced async `onAuthStateChange` (race condition) with sync `isConnectedRef` via `NetInfo.addEventListener`; `event !== 'SIGNED_OUT'` guard so explicit sign-outs work offline
  - `useNetworkState.ts`: `NetInfo.fetch()` on mount to seed initial state
  - `index.tsx`: `onRefresh={isOffline ? undefined : handleRefresh}` — disables pull-to-refresh offline
  - `TasksListView.tsx`: `isOffline?: boolean` prop → "No connection" empty state
- PR #88: estimation input defaults to `'0'`, display mapping `value={expectedMins === '0' ? '' : expectedMins}`
- PR #89: notifications — AppState re-checks on foreground; `Alert.alert()` replaces Toast+openSettings

## 2026-03-07 — AI analysis fix + shared error types + mobile toasts
- Root cause of AI rambling: `gemini-2.5-flash-lite` swapped in (commit `da6f23f`) — doesn't follow `responseSchema`. Reverted to `gemini-2.0-flash`.
- System prompt via `config.systemInstruction`, not merged into `contents`
- `AIAnalysisErrorCode` + `AI_ANALYSIS_ERROR_MESSAGES` in `shared/services/llm/service.ts`
- Mobile toasts: `react-native-toast-message`; replaced `InAppNotificationContext` entirely; `mobile/components/ToastConfig.tsx`
- Smart quotes (U+2018/U+2019) from Claude edits cause `TS1127` — fix with python3 replace

## 2026-03-07 — AI insight rebuild
- `detectOutliers`: `no_time_tracked`, `possible_timer_runaway` (>480min), `statistical_outlier` (>3x or <0.25x median ratio)
- `computeRatioPatterns`: median actual/expected ratio per tag/project; >20% deviation only; confidence low/medium/high at 2/3-4/5+ samples
- `shared/utils/aiPatterns.ts`: mirrors Deno edge function logic (Deno can't import from workspace)
- `npm run test:shared` now works — fixed to use `vitest run tests/unit/shared/`

## 2026-03-06 — Milestone 1 (recurring + subtasks) verification
- Tasks 1–10 already implemented; fixed FloatingBar maxWidth type (`DimensionValue` cast)
- `useViewTask.test.ts` failures (supabase._chain.then mock) — pre-existing

## 2026-03-04 — OTA updates + force update modal
- `mobile/hooks/useOTAUpdate.ts`: checks on launch, calls `reloadAsync()` after fetch; no-ops in `__DEV__`
- `mobile/hooks/useForceUpdate.ts`: reads `android_min_version` from `app_config` Supabase table
- `mobile/components/OTASplashOverlay.tsx`: full-screen teal overlay with animated progress bar
- `mobile/components/ForceUpdateModal.tsx`: non-dismissible modal → Play Store URL
- To force store update: bump `android_min_version` in Supabase dashboard

## 2026-03-02 — Expo SDK 54 → 55 upgrade
- expo 55.0.4, expo-router 55.0.3, react-native 0.83.2, React 19.2.0
- Root overrides critical in monorepo: reanimated 4.2.1, worklets 0.7.2, safe-area-context 5.6.2, screens 4.23.0
- `reactCompiler: true` in app.json experiments; removed `newArchEnabled` (now default)

## 2026-03-01 — Supabase P0 debt fixes
- RLS: bare `auth.uid()` → `(SELECT auth.uid())` on user_profiles, user_goals, goal_checkpoints, user_milestones
- CHECK constraints on `tasks.status/priority` (category since removed)
- `daily_logs` trigger: `trg_sync_daily_log` + `recalc_daily_log()` computes row from tasks on INSERT/UPDATE/DELETE
- Seed conflict: `ON CONFLICT ON CONSTRAINT daily_logs_user_id_date_key DO NOTHING`
