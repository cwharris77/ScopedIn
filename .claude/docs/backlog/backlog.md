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

- [ ] **[mobile] `getTagsForTask` is an unstable callback reference** — `contexts/TasksContext.tsx` + `app/(tabs)/index.tsx`
  Passed into a `useMemo` dependency array but recreated on every context render, so the memo busts constantly. Wrap `getTagsForTask` in `useCallback` at the context level.

- [ ] **[mobile] TaskCard is not memoized** — `components/TaskCard/index.tsx`
  No `React.memo` wrapper. Every filter/sort change causes ALL visible task cards to re-render. Wrap in `React.memo` and ensure parent callbacks are stable.

- [ ] **[mobile] Filter/sort handlers on home screen are not memoized** — `app/(tabs)/index.tsx` lines 46–78
  `handleTagToggle`, `handleProjectToggle`, `handlePriorityToggle`, `handleClearAllFilters` are recreated every render and passed down through `TasksListView` → `FilterBar`. Wrap each in `useCallback`.

- [ ] **[mobile] Context subscriptions are too broad** — all screens
  Every screen subscribes to the full `tasks` array from context. Any task update (timer tick, status change) re-renders all subscribers. Create granular selector hooks: `useActiveTasks()`, `useCompletedTasks()`, etc. that return memoized slices.

### P2 — Medium (schedule when feasible)

- [ ] **[mobile] `calculateStats()` called raw on every render** — `app/(tabs)/analytics.tsx` lines 76–94
  Inline function called in render body, not wrapped in `useMemo`. Runs O(N) reduction on every render. Fix: `useMemo([completedTasks])`.

- [ ] **[mobile] `GoalCards` computes `getLatestCheckpoint` & `getStreakForGoal` on every render** — `components/GoalCards.tsx` lines 54–86
  Called inside `.map()` with no memoization. If these are O(N) lookups, they run O(N²) per render. Verify hooks cache results; if not, memoize the results before the map.

- [ ] **[mobile] Chart inline style objects recreated on every render** — `app/(tabs)/_calendar/CalendarView.tsx` lines 151–196
  Each dot/line in the chart computes a style object inline (position, rotation). Memoize style arrays with `useMemo` or precompute outside render.

- [ ] **[mobile] `WeeklyDigestCard` and analytics cards re-render on any task change** — `components/WeeklyDigestCard.tsx`
  These components filter the full tasks array on every render. Use a `useCompletedTasks()` selector so they only re-render when completed tasks change.

- [ ] **[mobile] Inline arrow functions on `Pressable` callbacks in TaskCardActions** — `components/TaskCard/TaskCardActions.tsx` lines 29–43
  `() => onPause(taskId)` etc. are created fresh each render. If `TaskCardActions` is memoized, these will still bust it. Memoize with `useCallback` or pass task to parent callbacks.

### P3 — Low / Quick wins (can be cleaned up anytime)

- [ ] **[mobile] Inline text style `{ color: Colors.primary }` used repeatedly** — `components/TasksListView.tsx` line 150, `app/(tabs)/_calendar/TasksCalendarView.tsx` line 35
  Single-property object recreated each render. Extract to a named style constant.

- [ ] **[mobile] Consider FlashList for large task lists** — `components/TasksListView.tsx`
  Currently uses plain `FlatList`. If task lists grow beyond ~100 items, swap to `@shopify/flash-list` for windowing performance. Low priority until lists get large.

---

## Feature Backlog

- [x] Make event colors customizable
- [x] Add task search (filter tasks by name/description on list page)
- [x] Admin Panel
- [x] Filter by priority
- [ ] Set up Sentry and PostHog
- [x] Users should be able to mark completed tasks as in progress
- [ ] Add notification / auto-pause when task is running for too long
- [x] Update mobile tags to match rounded outline of web and also update them to go under the title like web mobile screen
- [x] Align web and mobile edit task, web click task title, mobile click edit button
- [ ] Add swipe gestures for edit or delete on mobile (research first)
