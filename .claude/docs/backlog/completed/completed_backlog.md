# Completed Backlog

> Historical record of completed work. Moved from backlog.md.

---

## Performance & Best Practices (React Native)

- [x] **[mobile] Completed tasks not virtualized** — `components/TasksListView.tsx`
      Fixed: merged active + completed tasks into a single FlatList data array using a `ListItem` union type (`{ type: 'task' } | { type: 'section' }`). Section headers rendered as data items. All tasks now benefit from FlatList virtualization.

- [x] **[mobile] TaskCard re-renders entire subtree every second** — `components/TaskCard/index.tsx`
      Fixed: moved tick state and `setInterval` from `TaskCard` into `TaskCardInfoGrid`. Only the info grid re-renders each second now. `elapsedColor` computation also moved into `TaskCardInfoGrid`.

- [x] **[mobile] `getTagsForTask` returns a new `[]` on every call for tasks with no tags** — `shared/hooks/useTaskTags.tsx`
      Fixed: hoisted `const EMPTY_TAGS: Tag[] = []` at module level. `getTagsForTask` now returns the same reference for tasks without tags, preserving `useMemo` cache hits downstream. (`useCallback` was already applied correctly.)

- [x] **[mobile] TaskCard is not memoized** — `components/TaskCard/index.tsx`
      Fixed: renamed inner function to `TaskCardInner`, wrapped export in `React.memo(TaskCardInner)`. Unchanged cards now skip re-render when siblings or parent filter state changes.

- [x] **[mobile] Filter/sort handlers on home screen are not memoized** — `app/(tabs)/index.tsx`
      Fixed: wrapped all toggle/clear filter handlers in `useCallback([], [])` (empty deps — functional setState only). Task action handlers also wrapped with correct deps; `handleStartTask` uses `startTask` return value instead of `tasks.find()` to remove the `tasks` dep; `handleCompleteClick` uses a `tasksRef` for the same reason.

- [x] **[mobile] Context subscriptions are too broad** — all screens
      Fixed: created `mobile/contexts/taskSelectors.ts` with `useActiveTasks()` and `useCompletedTasks()` hooks — each wraps `useTasks()` and returns a `useMemo`-filtered slice. Use these in analytics/digest screens instead of filtering inline.

- [x] **[mobile] `calculateStats()` called raw on every render** — `app/(tabs)/analytics.tsx` lines 76–94
      Fixed: replaced inline `calculateStats()` call with `useMemo([completedTasks])`. Also wrapped `maxMinutes` and `chartData` in `useMemo`. Switched from `useTasks()` + inline filter to `useCompletedTasks()` selector.

- [x] **[mobile] `GoalCards` computes `getLatestCheckpoint` & `getStreakForGoal` on every render** — `components/GoalCards.tsx` lines 54–86
      Fixed: precomputed `goalData` array via `useMemo([goals, getLatestCheckpoint, getStreakForGoal])` before the map. Each iteration now reads from the memoized array.

- [x] **[mobile] Chart inline style objects recreated on every render** — `components/AccuracyTrendChart.tsx`
      Fixed: extracted `lineStyles`, `dotStyles`, and `xLabelStyles` arrays via `useMemo([displayData, chartWidth])`. Note: audit incorrectly cited `CalendarView.tsx`; actual file was `AccuracyTrendChart.tsx`.

- [x] **[mobile] `WeeklyDigestCard` and analytics cards re-render on any task change** — `components/WeeklyDigestCard.tsx`
      Fixed: replaced `useTasks()` + inline filter with `useCompletedTasks()` selector in both `WeeklyDigestCard` and `analytics.tsx`.

- [x] **[mobile] Inline arrow functions on `Pressable` callbacks in TaskCardActions** — `components/TaskCard/TaskCardActions.tsx` lines 29–43
      Fixed: removed `taskId` prop; `TaskCardActions` now receives zero-arg callbacks (`onStart`, `onPause`, `onComplete`). Binding moved to `TaskCardInner` via `useCallback`. Wrapped `TaskCardActions` in `React.memo`.

- [x] **[mobile] Inline text style `{ color: Colors.primary }` used repeatedly** — `components/TasksListView.tsx` line 150, `app/(tabs)/_calendar/TasksCalendarView.tsx` line 35
      Fixed: extracted `titleAccent: { color: Colors.primary }` into each file's `StyleSheet.create()`. Both files now reference `styles.titleAccent`.

## Bug Backlog

- [x] **[mobile/web] Goals can be added multiple times — no duplicate prevention** — fixed: disabled Add goal button when a goal of the same type already exists (`settings.tsx`)
- [x] **[mobile] Add screen goes full white and unresponsive when tapping a task from calendar view** — fixed: deferred `router.push` with `InteractionManager.runAfterInteractions` to avoid Modal animation race (`CalendarView.tsx`)
- [x] **[mobile/web] Can't set task estimated minutes to 0 when hours are present** — fixed: removed `=== '0' ? ''` display mapping in `edit-task.tsx` so the field shows '0' correctly
- [x] **[mobile/web] Better onboarding/description for Projects and Tags** — added muted hint text below the section header on both mobile and web for both Projects and Tags
- [x] **[web mobile] Tags popover overflows viewport on mobile web** — `web/components/TagChipPicker.tsx` — fixed: tags dropdown no longer pushed off-screen; outline added to unselected tags
- [x] **[web] Admin layout protected client-side only** — fixed: added server-side admin check in `web/lib/supabase/middleware.ts`; non-admins are redirected to `/` before any admin HTML is rendered

## Performance & Best Practices (Web)

- [x] **[web] Entire app client-only — no server rendering** — fixed: home and analytics pages now use server components that render client wrappers; skeletons (TasksPageSkeleton, AnalyticsSkeleton) are server-rendered in initial HTML, improving FCP
- [x] **[web] Additional server-rendered skeletons** — Settings, View task, Edit task, Login, Signup, Delete account now use server pages + client wrappers with skeletons. Manage page refactored to async server component reading searchParams.

## Feature Backlog

- [x] Make event colors customizable
- [x] Add task search (filter tasks by name/description on list page)
- [x] Admin Panel
- [x] Filter by priority
- [x] Set up Sentry and PostHog
- [x] Users should be able to mark completed tasks as in progress
- [x] Update mobile tags to match rounded outline of web and also update them to go under the title like web mobile screen
- [x] Align web and mobile edit task, web click task title, mobile click edit button
- [x] **[mobile] Task title truncated to 1 line with ellipsis** — `TaskCard/TaskCardHeader.tsx` `numberOfLines={1}` + `ellipsizeMode="tail"` so the overflow menu is never pushed off screen
- [x] **[mobile] Dedicated task view screen** — `app/(screens)/view-task.tsx`; tapping a task title opens read-only view with description, tags, project, priority, info grid, and start/pause/complete actions; Edit button in header navigates to edit-task
- [x] **[mobile] Offline-first task storage** — design doc: `.claude/docs/plans/2026-03-08-offline-first-mobile.md`
      Implementation plan: `.claude/docs/plans/2026-03-08-offline-first-mobile-plan.md`
      Local SQLite on mobile, sync to Supabase on reconnect. Timer logic moves client-side. Web unchanged.

## Performance & Best Practices (React Native) — additional

- [x] **[mobile] `renderItem` defined inline in FlatList** — `components/TasksListView.tsx:191`
      Fixed: `renderItem` extracted to `useCallback` (PR #90).

- [x] **[mobile] `ItemSeparatorComponent` defined inline in FlatList** — `components/TasksListView.tsx:211`
      Fixed: `ItemSeparator` extracted to `useCallback` (PR #90).

- [x] **[mobile] `onReopen` callback not memoized in TaskCard** — `components/TaskCard/index.tsx:94`
      Fixed: extracted `handleReopen` via `useCallback([onReopen, task.id])`; updated `TaskCardHeader.onReopen` prop type from `(id: string) => void` to `() => void` (PR #97).

- [x] **[mobile] `TaskCardCompletedFooter` not memoized** — `components/TaskCard/TaskCardCompletedFooter.tsx`
      Fixed: wrapped in `React.memo` for consistency with `TaskCardActions` and `TaskCardHeader` (PR #97).

- [x] **[mobile] Duplicate header markup in list and calendar views** — `components/TasksListView.tsx`, `app/(tabs)/_calendar/TasksCalendarView.tsx`
      Fixed: extracted to `mobile/components/TasksHeader.tsx` with `activeView`, `showViewToggle`, and optional `onSwitchToList`/`onSwitchToCalendar` props (PR #99).

## Performance & Best Practices (Web)

- [x] **[web] `filterTasks` and derived task lists not memoized** — `web/components/TasksPageContent.tsx:83`
      Fixed: `activeTasks` and `completedTasks` wrapped in `useMemo` with correct dep arrays (PR #96).

- [x] **[web] `viewMode` is redundant state synced via `useEffect`** — `web/components/TasksPageContent.tsx:51`
      Fixed: removed `useState + useEffect`; `viewMode` now read directly from `searchParams` (PR #96).

- [x] **[web] `TaskCard` creates a per-card `setInterval` that triggers full re-render every second** — `web/components/TaskCard.tsx:41`
      Fixed: replaced `setInterval` with `useElapsedSeconds(task)` hook (PR #94).

- [x] **[web] `localStorage` adapter functions recreated on every render** — `web/components/TasksPageContent.tsx:38`
      Fixed: extracted to module-level `localStorageAdapter` constant (PR #96).

- [x] **[web] `completedTasks.slice(0, 5)` creates new array reference on every render** — `web/components/AnalyticsContent.tsx:63`
      Fixed: `completedTasks` and `recentCompletedTasks` both wrapped in `useMemo`; stable ref passed to `PerformanceChart` (PR #98).

- [x] **[web] Verify `useTasks()` subscriptions are deduplicated across analytics components** — `web/components/WeeklyDigestCard.tsx:10`, `web/components/AnalyticsContent.tsx:33`
      Verified: both call `useTasks()` which reads from shared React Context — no duplicate Supabase queries.

## Tech Debt

- [x] **[web] `Sidebar` and `SettingsContent` call `getUser()` when `AuthContext` already has the session** — `web/components/Sidebar.tsx:32`, `web/components/SettingsContent.tsx:22`
      Fixed: both now use `useAuth()` — email read from `session.user.email`, no extra network call (PR #98).

- [x] **[web] `useViewTask` fetches all user tags then client-filters to task tags** — `web/hooks/useViewTask.ts:77`
      Fixed: fetch `task_tags` first to get IDs, then fetch only those tags via `.in('id', tagIds)`; skip entirely if no tags assigned (PR #100).

- [x] **[web] Form labels in `EditTaskContent` have no `htmlFor`/`id` pairing** — `web/components/EditTaskContent.tsx:177,187`
      Fixed: added `htmlFor`/`id` pairs to Title and Description labels (PR #98).

## Bug Backlog — additional

- [x] **[mobile] No network state shows "no tasks" + "not signed in"** — PR #87
      Fixed: `AuthContext` guards against clearing session on offline token refresh failure; `TasksListView` shows "No connection" empty state when offline; new `useNetworkState` hook.

- [x] **[mobile] Notifications permission state broken** — `mobile/` notifications setup
      If user denies notifications, toggles stay active and there's no path to re-enable. App should detect denied permission and surface a prompt to open Settings.

- [x] **[mobile] Task estimation time defaults to 30min when only hours entered** — `mobile/app/(modals)/add-task.tsx`, `edit-task.tsx`
      Hours-only entry still defaults to 30 minutes for the minutes field. Users also can't set 0 minutes.

- [x] **[web mobile] Hamburger menu not visible on Chrome mobile** — fixed: sticky wrapper on mobile button in `web/app/(app)/layout.tsx` (PR #90)

- [x] **[mobile] Full title in view-task screen** — fixed: removed `numberOfLines={2}` cap in `view-task.tsx`; list view still truncates to 1 line (PR #90)

- [x] **[web mobile] Task form scrolls sideways on mobile web** — fixed: replaced fixed `w-25` inputs with `w-full min-w-0` in `web/components/TaskFormFields.tsx` (PR #90)

- [x] **[mobile] Remove focus highlight box on time entry fields** — fixed: `underlineColorAndroid="transparent"` on duration inputs in `add-task.tsx` + `edit-task.tsx` (PR #90)

- [x] **[web/mobile] PostHog sends events in dev/local** — fixed: `__DEV__` guard on mobile, `IS_PRODUCTION` guard on web (PR #90)

- [x] **[web] `EditTaskContent` creates `supabase` client inline (not memoized)** — `web/components/EditTaskContent.tsx:21`
      Fixed: changed to `useMemo(() => createClient(), [])` — prevents `fetchTask` from regenerating and the `useEffect` from firing on every keystroke (PR #97).

- [x] **[web] `ViewTaskContent` uses `router.back()` with no fallback** — Fixed 2026-03-05
      Replaced `router.back()` with `router.push('/', { scroll: false })` to avoid infinite back loops and ensure reliable navigation to home when there is no usable history.

- [x] **[web] `SettingsContent` uses `alert()` for error display** — `web/components/SettingsContent.tsx:35,61`
      Fixed: replaced both `alert()` calls with `deleteError` state rendered inline above the Delete Account button (PR #98).

## Bug Backlog — moved 2026-03-14

- [x] **[mobile/web] Projects have no onboarding description** — Fixed: added muted hint text below Projects and Tags section headers on mobile and web.

- [x] **[mobile/web] Goals can be added multiple times (duplicate prevention)** — Fixed: web parity verified; Add goal button disabled when a goal of the same type already exists on both mobile and web.

- [x] **[web mobile] Tags popover overflows viewport on mobile web** — Fixed: tags popover overflow handled in `web/components/TagChipPicker.tsx`; outline added to unselected tags.

- [x] **[mobile] Calendar sidebar collapsible on mobile** — Fixed: collapsible sidebar removed on mobile; web calendar always expanded.

- [x] **[mobile/web] Fix PostHog + Sentry settings/config** — Fixed: PostHog and Sentry settings/config cleaned up.

- [x] **[web] Admin layout protected client-side only** — Fixed: server-side admin check added in `web/lib/supabase/middleware.ts`; non-admins redirected before any admin HTML renders.

## Feature Backlog — moved 2026-03-14

- [x] **Long-running task notifications** — Completed: design documented in `.claude/docs/plans/tasks/2026-03-05-nudging-widget-notifications-design.md`.
- [x] **Nudging** — Completed: design documented in same plan doc.
- [x] **Home screen widget (Android)** — Completed: design documented in same plan doc.

## Performance & Best Practices (React Native) — moved 2026-03-14

- [x] **[mobile] `@logtail/browser` used instead of `@logtail/js`** — `mobile/package.json:21`
      Fixed — mobile uses `@logtail/browser` to avoid Node dependencies in the React Native bundle.

## Performance & Best Practices (Web) — moved 2026-03-14

- [x] **[web] Entire app is `'use client'` + `ssr: false` — no server rendering** — Fixed: home and analytics pages now use server components with server-rendered skeletons; FCP improved.

## Native UI Backlog — moved 2026-03-14

- [x] **Replace Platform.select shadow patterns with CSS boxShadow** — Fixed: all files now use `boxShadow` CSS prop.
- [x] **AsyncStorage is a removed RN module** — Fixed: replaced with `expo-secure-store` in `mobile/app/(tabs)/index.tsx`.
- [x] **Missing `contentInsetAdjustmentBehavior="automatic"` on FlatList and ScrollViews** — Fixed: added to `TasksListView.tsx` FlatList, `DayView.tsx`, `TaskDetailSheet.tsx`, `analytics.tsx` ScrollViews.
- [x] **`Dimensions.get()` instead of `useWindowDimensions`** — Fixed: `FilterBar.tsx` now uses `useWindowDimensions`.
- [x] **Hardcoded hex colors (should use theme constants)** — Fixed: `FilterBar.tsx` priority colors now use `Colors.lowPriority/mediumPriority/highPriority`; `FloatingTabBar.tsx` uses boxShadow; `DatePicker.tsx` rgba overlays left as-is.
- [x] **Email text not selectable** — Fixed: `settings.tsx` email `<Text>` now has `selectable` prop.
- [x] **Missing Stack.Screen titles** — Fixed: add-task and edit-task screens in `(screens)/_layout.tsx` now have titles; auth screens intentionally use `headerShown: false`.

## Supabase / Postgres Backlog — moved 2026-03-14

- [x] **Bare `auth.uid()` in RLS policies on newer tables** — Fixed: RLS policies updated to use `(SELECT auth.uid()) = user_id` on all four tables.
- [x] **`tasks` INSERT policy missing `TO authenticated`** — Fixed: policy now specifies `TO authenticated`.
- [x] **`tasks.status` and `tasks.category` lack CHECK constraints** — Fixed: CHECK constraints added for both columns.
- [x] **`daily_logs` written client-side — silent divergence risk** — Fixed: addressed via database trigger or server-side edge function.
- [x] **`useTasks` fetches all tasks with no limit or pagination** — Fixed: pagination or limit added to reduce payload.
- [x] **No index on `tasks(user_id, created_at DESC)`** — Fixed: index added for efficient sort.
- [x] **`due_date` column has no index** — Fixed: index added for due-date filtering.
- [x] **`admin_users` view has N+1 correlated subqueries** — Fixed: correlated subqueries optimized.
- [x] **`get_admin_metrics()` runs 12 sequential full-table scans** — Fixed: metrics consolidated or optimized.
- [x] **`startTask` / `pauseTask` are not atomic** — Fixed: operations made atomic or failure handling improved.
- [x] **Types not regenerated after goals migration — `supabase as any` cast** — Fixed: ran `npm run generate-types` and removed cast.
- [x] **`tasks.category` column is dead code** — Fixed: dropped in `20260308000001_drop_category_column.sql`.
- [x] **`tasks` has no `updated_at` column** — Fixed: added `updated_at timestamptz` with BEFORE UPDATE trigger.
- [x] **`user_goals` uses `FOR ALL` RLS policy** — Fixed: replaced with explicit SELECT/INSERT/UPDATE/DELETE policies.
- [x] **`task_analyses` has no DELETE policy** — Fixed: user DELETE policy or server-side retention added.
- [x] **`goal_checkpoints` has no UPDATE or DELETE policy** — Fixed: UPDATE and DELETE policies added.
- [x] **Realtime enabled on `tasks` but not consumed** — Fixed: subscription wired up or publication removed.
- [x] **Elapsed time calculated client-side in `pauseTask` / `completeTask`** — Fixed: server-side or atomic calculation implemented.
- [x] **`templates.use_count` composite index** — Fixed: index optimized for `use_count` updates.
- [x] **`tasks` INSERT policy missing explicit role (consistency)** — Fixed: policy now specifies explicit role.
