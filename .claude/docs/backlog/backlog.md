# Backlog

> Future work, not yet scheduled.

---

## Performance & Best Practices (React Native)

> Prioritized audit against React/React Native best practices. Each item links to the affected file.

### P0 — Critical (fix soon)

- [x] **[mobile] Completed tasks not virtualized** — `components/TasksListView.tsx`
  Fixed: merged active + completed tasks into a single FlatList data array using a `ListItem` union type (`{ type: 'task' } | { type: 'section' }`). Section headers rendered as data items. All tasks now benefit from FlatList virtualization.

- [x] **[mobile] TaskCard re-renders entire subtree every second** — `components/TaskCard/index.tsx`
  Fixed: moved tick state and `setInterval` from `TaskCard` into `TaskCardInfoGrid`. Only the info grid re-renders each second now. `elapsedColor` computation also moved into `TaskCardInfoGrid`.

### P1 — High (address in next sprint)

- [x] **[mobile] `getTagsForTask` returns a new `[]` on every call for tasks with no tags** — `shared/hooks/useTaskTags.tsx`
  Fixed: hoisted `const EMPTY_TAGS: Tag[] = []` at module level. `getTagsForTask` now returns the same reference for tasks without tags, preserving `useMemo` cache hits downstream. (`useCallback` was already applied correctly.)

- [x] **[mobile] TaskCard is not memoized** — `components/TaskCard/index.tsx`
  Fixed: renamed inner function to `TaskCardInner`, wrapped export in `React.memo(TaskCardInner)`. Unchanged cards now skip re-render when siblings or parent filter state changes.

- [x] **[mobile] Filter/sort handlers on home screen are not memoized** — `app/(tabs)/index.tsx`
  Fixed: wrapped all toggle/clear filter handlers in `useCallback([], [])` (empty deps — functional setState only). Task action handlers also wrapped with correct deps; `handleStartTask` uses `startTask` return value instead of `tasks.find()` to remove the `tasks` dep; `handleCompleteClick` uses a `tasksRef` for the same reason.

- [x] **[mobile] Context subscriptions are too broad** — all screens
  Fixed: created `mobile/contexts/taskSelectors.ts` with `useActiveTasks()` and `useCompletedTasks()` hooks — each wraps `useTasks()` and returns a `useMemo`-filtered slice. Use these in analytics/digest screens instead of filtering inline.

### P2 — Medium (schedule when feasible)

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

### P3 — Low / Quick wins (can be cleaned up anytime)

- [x] **[mobile] Inline text style `{ color: Colors.primary }` used repeatedly** — `components/TasksListView.tsx` line 150, `app/(tabs)/_calendar/TasksCalendarView.tsx` line 35
  Fixed: extracted `titleAccent: { color: Colors.primary }` into each file's `StyleSheet.create()`. Both files now reference `styles.titleAccent`.

- [ ] **[mobile] Consider FlashList for large task lists** — `components/TasksListView.tsx`
  Currently uses plain `FlatList`. If task lists grow beyond ~100 items, swap to `@shopify/flash-list` for windowing performance. Deferred — not actionable until list sizes grow.

---

## Bug Backlog

- [x] **[mobile/web] Goals can be added multiple times — no duplicate prevention** — fixed: disabled Add goal button when a goal of the same type already exists (`settings.tsx`)
- [x] **[mobile] Add screen goes full white and unresponsive when tapping a task from calendar view** — fixed: deferred `router.push` with `InteractionManager.runAfterInteractions` to avoid Modal animation race (`CalendarView.tsx`)
- [x] **[mobile/web] Can't set task estimated minutes to 0 when hours are present** — fixed: removed `=== '0' ? ''` display mapping in `edit-task.tsx` so the field shows '0' correctly
- [x] **[mobile/web] Better onboarding/description for Projects and Tags** — added muted hint text below the section header on both mobile and web for both Projects and Tags

---

## Feature Backlog

- [x] Make event colors customizable
- [x] Add task search (filter tasks by name/description on list page)
- [x] Admin Panel
- [x] Filter by priority
- [x] Set up Sentry and PostHog
- [x] Users should be able to mark completed tasks as in progress
- [ ] **Long-running task notifications** — notify + action buttons (Pause / Keep Going) when task exceeds 1.25x estimate; fallback 2hr threshold for tasks with no estimate. Design: `plans/2026-03-05-nudging-widget-notifications-design.md`. Requires `expo-notifications` + app rebuild.
- [ ] **Nudging** — due-date nudge (9am day-of) + idle nudge (10am/2pm if nothing tracked today). Design: same doc. Same rebuild as above.
- [ ] **Home screen widget (Android)** — active task name + elapsed time + Pause/Complete/Open App buttons. `react-native-android-widget`. Design: same doc. Can share rebuild with notifications.
- [ ] **Home screen widget (iOS)** — WidgetKit (SwiftUI) + App Groups for shared state. Interactive buttons require iOS 17+. **Blocked: needs Apple Developer account.** Design: same doc.
- [x] Update mobile tags to match rounded outline of web and also update them to go under the title like web mobile screen
- [x] Align web and mobile edit task, web click task title, mobile click edit button
- [ ] Add swipe gestures for edit or delete on mobile (research first)
- [x] **[mobile] Task title truncated to 1 line with ellipsis** — `TaskCard/TaskCardHeader.tsx` `numberOfLines={1}` + `ellipsizeMode="tail"` so the overflow menu is never pushed off screen
- [x] **[mobile] Dedicated task view screen** — `app/(screens)/view-task.tsx`; tapping a task title opens read-only view with description, tags, project, priority, info grid, and start/pause/complete actions; Edit button in header navigates to edit-task
