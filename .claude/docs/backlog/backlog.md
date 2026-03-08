# Backlog

> Future work, not yet scheduled.

---

## Completed

### Performance & Best Practices (React Native)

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

### Bug Backlog

- [x] **[mobile/web] Goals can be added multiple times — no duplicate prevention** — fixed: disabled Add goal button when a goal of the same type already exists (`settings.tsx`)
- [x] **[mobile] Add screen goes full white and unresponsive when tapping a task from calendar view** — fixed: deferred `router.push` with `InteractionManager.runAfterInteractions` to avoid Modal animation race (`CalendarView.tsx`)
- [x] **[mobile/web] Can't set task estimated minutes to 0 when hours are present** — fixed: removed `=== '0' ? ''` display mapping in `edit-task.tsx` so the field shows '0' correctly
- [x] **[mobile/web] Better onboarding/description for Projects and Tags** — added muted hint text below the section header on both mobile and web for both Projects and Tags

### Feature Backlog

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

---

## Todo

### Performance & Best Practices (React Native)

> Prioritized audit against React/React Native best practices. Each item links to the affected file.

#### P0 — Critical (fix soon)

_(none remaining)_

#### P1 — High (address in next sprint)

- [ ] **[mobile] `renderItem` defined inline in FlatList** — `components/TasksListView.tsx:191`
      A new function reference is created on every render of `TasksListView`, causing FlatList to treat all visible items as changed and re-render them — defeating `React.memo` on `TaskCard`. Extract to `useCallback`.

#### P2 — Medium (schedule when feasible)

- [ ] **[mobile] `ItemSeparatorComponent` defined inline in FlatList** — `components/TasksListView.tsx:211`
      New function reference every render; extract to a stable component or `useCallback`.

- [ ] **[mobile] `onReopen` callback not memoized in TaskCard** — `components/TaskCard/index.tsx:94`
      `() => onReopen(task.id)` is an inline arrow in render. `handleStart`/`handlePause`/`handleComplete` are already `useCallback` — `onReopen` should match.

- [ ] **[mobile] `TaskCardCompletedFooter` not memoized** — `components/TaskCard/TaskCardCompletedFooter.tsx`
      `TaskCardActions` and `TaskCardHeader` are wrapped in `React.memo`; `TaskCardCompletedFooter` is not. Wrap it for consistency.

#### P3 — Low / Quick wins (can be cleaned up anytime)

- [ ] **[mobile] Duplicate header markup in list and calendar views** — `components/TasksListView.tsx`, `app/(tabs)/_calendar/TasksCalendarView.tsx`
      The title block + view toggle buttons are copy-pasted between both views (~30 lines). Extract to a shared `TasksHeader` component.

- [ ] **[mobile] `@logtail/browser` used instead of `@logtail/js`** — `mobile/package.json:21`
      The browser package is the web variant. Mobile should use `@logtail/js` (universal). Works but semantically wrong and could misbehave on Android.

- [ ] **[mobile] Consider FlashList for large task lists** — `components/TasksListView.tsx`
      Currently uses plain `FlatList`. If task lists grow beyond ~100 items, swap to `@shopify/flash-list` for windowing performance. Deferred — not actionable until list sizes grow.

### Performance & Best Practices (Web)

> Prioritized audit against Vercel React best practices. Each item links to the affected file.

#### P0 — Critical (fix soon)

- [ ] **[web] `filterTasks` and derived task lists not memoized** — `web/components/TasksPageContent.tsx:83`
      `filterTasks()`, `activeTasks`, and `completedTasks` are re-computed inline on every render. Any state change (search input, modal open, interval tick) re-filters the full task list. Wrap all three in `useMemo`. (`rerender-memo`)

- [ ] **[web] `viewMode` is redundant state synced via `useEffect`** — `web/components/TasksPageContent.tsx:51`
      `viewMode` is always equal to `searchParams.get('view') || 'list'`. The `useState + useEffect` pattern causes an extra render cycle on every URL change. Remove both; read `searchParams` directly. (`rerender-derived-state-no-effect`)

#### P1 — High (address in next sprint)

- [ ] **[web] `TaskCard` creates a per-card `setInterval` that triggers full re-render every second** — `web/components/TaskCard.tsx:41`
      Each running task card owns a 1-second interval that calls `setNow(Date.now())`, re-rendering the entire card subtree on every tick. A shared `useNow` hook already exists at `shared/hooks/useNow.ts` — use it. For the elapsed display, consider a ref + direct DOM mutation to avoid re-rendering non-elapsed parts. (`rerender-use-ref-transient-values`)

- [ ] **[web] `localStorage` adapter functions recreated on every render** — `web/components/TasksPageContent.tsx:38`
      The `getItem` and `setItem` adapters passed to `useCalendarColorMode` are defined inline, creating new function references each render and forcing the hook to re-initialize. Extract as stable module-level constants. (`js-cache-storage`, `rerender-memo`)

#### P2 — Medium (schedule when feasible)

- [ ] **[web] `completedTasks.slice(0, 5)` creates new array reference on every render** — `web/components/AnalyticsContent.tsx:63`
      Inline `.slice()` passed as a prop to `PerformanceChart` produces a new array each render, bypassing any memoization inside `PerformanceChart`. Memoize with `useMemo`. (`rerender-memo`)

- [ ] **[web] Entire app is `'use client'` + `ssr: false` — no server rendering** — `web/app/**/page.tsx`
      Every page shell is client-only; nothing renders until the JS bundle hydrates, hurting FCP. Pages like analytics and tasks could ship a server-rendered skeleton/layout while data loads client-side via Suspense boundaries. (`async-suspense-boundaries`, `server-parallel-fetching`)

#### P3 — Low / Quick wins (can be cleaned up anytime)

- [ ] **[web] Verify `useTasks()` subscriptions are deduplicated across analytics components** — `web/components/WeeklyDigestCard.tsx:10`, `web/components/AnalyticsContent.tsx:33`
      Multiple components on the analytics page call `useTasks()` independently. Confirm they all share Context state and none trigger duplicate Supabase queries; if any do, consolidate via prop-drilling or a shared selector hook. (`client-swr-dedup`)

### Tech Debt

- [ ] **[web] `Sidebar` and `SettingsContent` call `getUser()` when `AuthContext` already has the session** — `web/components/Sidebar.tsx:32`, `web/components/SettingsContent.tsx:22`
      Both components call `supabase.auth.getUser()` in a `useEffect` just to get the user's email. `AuthContext` already exposes the session, which contains `session.user.email`. Replace both with `useAuth()`.

- [ ] **[web] `AddTaskModal` and `EditTaskContent` independently fetch tags and projects from Supabase** — `web/components/AddTaskModal.tsx:36`, `web/components/EditTaskContent.tsx:64`
      Both forms fetch tags and projects directly via Supabase queries, duplicating data that's already loaded by `useTags()` and `useProjects()` in the parent page context. Pass them in as props or consume the shared hooks instead.

- [ ] **[web] Project dropdown UI is duplicated between `AddTaskModal` and `EditTaskContent`** — `web/components/AddTaskModal.tsx:147`, `web/components/EditTaskContent.tsx:197`
      ~60 lines of identical project dropdown markup (button, backdrop, list, color dot). Extract to a shared `<ProjectPicker>` component in `web/components/`.

- [ ] **[web] `useViewTask` fetches all user tags then client-filters to task tags** — `web/hooks/useViewTask.ts:77`
      `supabase.from('tags').select('*').eq('user_id', ...)` loads every user tag, then filters to those matching `task_tags`. This is an over-fetch proportional to tag count. Join through `task_tags` directly, or consume the shared `useTags` + `useTaskTags` hooks.

- [ ] **[web] `useViewTask.ts` has `supabase as any` cast for `task_sessions`** — `web/hooks/useViewTask.ts:82`
      A TODO comment notes that types are stale. Run `npm run generate-types` after confirming the `task_sessions` migration is applied, then remove the cast.

- [ ] **[web] Form labels in `EditTaskContent` have no `htmlFor`/`id` pairing** — `web/components/EditTaskContent.tsx:177,187`
      `<label>` elements for Title and Description fields use only visual styling — no `htmlFor` attribute, no `id` on the input. Screen readers can't associate the label with the field; clicking the label won't focus the input. Add `htmlFor`+`id` pairs.

### Bug Backlog

#### P0 — Critical (fix now)

- [x] **[mobile] No network state shows "no tasks" + "not signed in"** — PR #87
      Fixed: `AuthContext` guards against clearing session on offline token refresh failure; `TasksListView` shows "No connection" empty state when offline; new `useNetworkState` hook.

- [x] **[mobile] Notifications permission state broken** — `mobile/` notifications setup
      If user denies notifications, toggles stay active and there's no path to re-enable. App should detect denied permission and surface a prompt to open Settings.

- [x] **[mobile] Task estimation time defaults to 30min when only hours entered** — `mobile/app/(modals)/add-task.tsx`, `edit-task.tsx`
      Hours-only entry still defaults to 30 minutes for the minutes field. Users also can't set 0 minutes.

#### P1 — High impact (quick wins)

- [ ] **[web mobile] Hamburger menu not visible on Chrome mobile** — `web/`
      Page starts too low in Chrome on mobile, cutting off the hamburger. Est: 5m.

- [ ] **[mobile] Show full task titles in list view** — `mobile/components/TaskCard/TaskCardHeader.tsx`
      Task name truncated to 1 line. Increase `numberOfLines` or remove cap. Est: 5m.

- [ ] **[web mobile] Task form scrolls sideways on mobile web** — `web/components/AddTaskModal.tsx` or similar
      Horizontal overflow on the task creation form on mobile web. Est: 5m.

- [ ] **[mobile] Remove focus highlight box on time entry fields** — `mobile/app/(modals)/add-task.tsx`, `edit-task.tsx`
      Highlight ring appears when tapping hour/minute inputs. Est: 2m.

- [ ] **[web/mobile] PostHog sends events in dev/local** — `mobile/lib/posthog.ts`, `web/`
      Dev sessions polluting analytics. Gate `posthog.capture` behind `!__DEV__` on mobile and `process.env.NODE_ENV !== 'development'` on web. Est: 3m.

#### P2 — Medium effort

- [ ] **[mobile/web] Projects have no onboarding description** — `mobile/app/(modals)/add-task.tsx`, `web/`
      Users don't understand what projects are for. Add tooltip or muted hint text. Est: 10m.

- [ ] **[mobile/web] Goals can be added multiple times (duplicate prevention)** — `mobile/`, `web/`
      Already fixed on mobile settings screen — verify web parity.

- [ ] **[web mobile] Tags popover overflows viewport on mobile web** — `web/components/TagChipPicker.tsx` or similar
      Tags dropdown pushed off-screen when multiple tags selected. Also add outline to unselected tags. Est: 30m.

- [ ] **[mobile] Calendar sidebar collapsible on mobile** — `mobile/app/(tabs)/_calendar/`
      Remove collapsible sidebar on mobile; keep web always expanded. Est: 10m.

- [ ] **[mobile/web] Fix PostHog + Sentry settings/config** — `mobile/lib/posthog.ts`, `web/lib/`
      General settings cleanup. Est: 15m.

#### P3 — Bigger work

- [ ] **[mobile] Core flow: short tasks tedious to start/stop** — `mobile/`
      Queue tasks so next one auto-starts when previous completes. Est: 2h.

- [ ] **[mobile] Core problem: users forget to start task in ScopedIn** — `mobile/`
      Paused. Explore AI or UX-based solution for prompting users to log their work. Est: 90m+.

- [ ] **[web/mobile] Offline-first task storage** — design doc: `.claude/docs/plans/2026-03-08-offline-first-mobile.md`
      Implementation plan: `.claude/docs/plans/2026-03-08-offline-first-mobile-plan.md`
      Local SQLite on mobile, sync to Supabase on reconnect. Timer logic moves client-side. Web unchanged.

#### Backlog / Future

- [ ] **[mobile/web] Document ingestion → task creation** — `supabase/functions/`
      Accept a list of documents, analyze them with AI, generate tasks. Est: 2.5h+.

---

### Bug Backlog (Web)

- [ ] **[web] `EditTaskContent` creates `supabase` client inline (not memoized)** — `web/components/EditTaskContent.tsx:21`
      `const supabase = createClient()` at the component body creates a new client instance on every render. `fetchTask` has `supabase` as a `useCallback` dep, so it re-creates on every render too, causing the `useEffect` to fire on every keystroke (while the user types in the form). Fix: `useMemo(() => createClient(), [])`, matching the pattern in `useViewTask.ts:35`.

- [x] **[web] `ViewTaskContent` uses `router.back()` with no fallback** — Fixed 2026-03-05
      Replaced `router.back()` with `router.push('/', { scroll: false })` to avoid infinite back loops and ensure reliable navigation to home when there is no usable history.

- [ ] **[web] `SettingsContent` uses `alert()` for error display** — `web/components/SettingsContent.tsx:35,61`
      Two `alert()` calls in the account deletion flow. `alert()` blocks the thread and is visually jarring. Replace with inline error state rendered in the UI.

- [ ] **[web] Admin layout protected client-side only** — `web/app/(app)/admin/layout.tsx`
      Admin access check (`useIsAdmin`) runs client-side after hydration. There is a window where admin HTML is briefly rendered for non-admins before the redirect fires. Add a middleware or server-side check to guard the `/admin` route tree.

### Feature Backlog

- [ ] **Long-running task notifications** — notify + action buttons (Pause / Keep Going) when task exceeds 1.25x estimate; fallback 2hr threshold for tasks with no estimate. Design: `.claude/docs/plans/tasks/2026-03-05-nudging-widget-notifications-design.md`. Requires `expo-notifications` + app rebuild.
- [ ] **Nudging** — due-date nudge (9am day-of) + idle nudge (10am/2pm if nothing tracked today). Design: same doc. Same rebuild as above.
- [ ] **Home screen widget (Android)** — active task name + elapsed time + Pause/Complete/Open App buttons. `react-native-android-widget`. Design: same doc. Can share rebuild with notifications.
- [ ] **Home screen widget (iOS)** — WidgetKit (SwiftUI) + App Groups for shared state. Interactive buttons require iOS 17+. **Blocked: needs Apple Developer account.** Design: same doc.
- [ ] Add swipe gestures for edit or delete on mobile (research first)
