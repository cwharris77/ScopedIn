# Mobile App Audit — Best Practices

Date: 2026-03-14
Scope: `/mobile/` (Expo/React Native), relevant `/shared/` code

---

## P0 — Critical / Data-Loss Risk

### 1. Task delete has no confirmation dialog
**File:** `mobile/components/TaskCard/TaskCardHeader.tsx:111–119`
Tapping "Delete" in the task overflow menu sets `pendingDeleteRef.current = task.id` then closes the popover. The actual delete fires in `onCloseComplete`. There is no `Alert.alert()` confirmation. The user can accidentally delete a task with a single tap and there is no undo. The `deleteTask` in `hooks/useTasks.ts:120` performs a hard Supabase delete — the row is gone.

**Fix:** Add an `Alert.alert('Delete task?', ..., [{ text: 'Delete', style: 'destructive', onPress: ... }])` before setting `pendingDeleteRef`.

---

### 2. `error` state in `useTasks` is dead — errors are silently swallowed
**File:** `mobile/hooks/useTasks.ts:23`
`const [error] = useState<{ message: string } | null>(null)` — the setter is never used. `loadFromDb` has no error handling at all; if the SQLite query throws, the error is unhandled and the tasks list stays empty with no user feedback. The hook returns `error` (always `null`) which callers check — they will never see an error.

**Fix:** Wire `setError` to the `loadFromDb` catch path. Surface a meaningful error state to the UI.

---

## P1 — Bug / UX Regression

### 3. `edit-task.tsx` uses `KeyboardAvoidingView` while `add-task.tsx` explicitly avoids it
**File:** `mobile/app/(screens)/edit-task.tsx:208–210`
`add-task.tsx` has a comment at line 3: "Uses native stack presentation for reliable keyboard handling (no KeyboardAvoidingView)". `edit-task.tsx` still uses `KeyboardAvoidingView` with `behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`. On Android this causes the view to shift or content to be clipped when the keyboard opens — exactly the issue `add-task` was fixed to avoid.

**Fix:** Remove `KeyboardAvoidingView` from `edit-task.tsx` and match the `add-task` pattern: `ScrollView` with `keyboardShouldPersistTaps="handled"` and `keyboardDismissMode="on-drag"`.

---

### 4. `TasksListView` — `renderSectionHeader` is not `useCallback`-wrapped and allocates on every render
**File:** `mobile/components/TasksListView.tsx:85–92`
`renderSectionHeader` is a plain function defined inside the component body. It is called from inside `renderItem` (which is a `useCallback`), so each `renderItem` call creates a new closure. This defeats the memoization in `renderItem`. The section header function should be hoisted or wrapped in `useCallback`.

**Fix:** Wrap `renderSectionHeader` in `useCallback` with `[]` deps since it has no external dependencies.

---

### 5. `TasksListView` — no `FlatList` performance props on the main task list
**File:** `mobile/components/TasksListView.tsx:208–227`
The main task `FlatList` has no `initialNumToRender`, `windowSize`, `removeClippedSubviews`, or `getItemLayout`. The calendar `CalendarView` (`_calendar/CalendarView.tsx:222–227`) does set these. With many tasks the initial render draws all items, causing slow mount and increased memory pressure.

**Fix:** Add `initialNumToRender={10}`, `windowSize={5}`, `removeClippedSubviews={true}` to the `FlatList` in `TasksListView`. If task cards have a fixed height, add `getItemLayout` for O(1) scroll-to-index.

---

### 6. Sentry `tracesSampleRate: 1.0` in production
**File:** `mobile/app/_layout.tsx:44`
`tracesSampleRate: 1.0` records 100% of transactions. At scale this generates significant overhead and will bloat your BetterStack/Sentry quota. This is a dev/testing default, not a production default.

**Fix:** Lower to `0.1` (10%) or `0.2` for production. Guard with `__DEV__ ? 1.0 : 0.1` if you want full traces locally.

---

### 7. `TaskCardActions` buttons have no `accessibilityRole` or `accessibilityLabel`
**File:** `mobile/components/TaskCard/TaskCardActions.tsx:30–57`
The Start, Pause, and Finish `Pressable` elements have no `accessibilityRole="button"` or `accessibilityLabel`. Screen readers cannot identify these controls. Other Pressables in the codebase (e.g. `TaskCard/index.tsx:61–62`, `TaskTimerFloatingBar.tsx:53`) correctly include these attributes.

**Fix:** Add `accessibilityRole="button"` and dynamic `accessibilityLabel` (e.g. `"Start task"`, `"Pause task"`, `"Finish task"`) to all three buttons.

---

### 8. Projects screen inline form has no keyboard handling
**File:** `mobile/app/(tabs)/projects.tsx:49+`
`ProjectsList` and `TagsList` render `TextInput` inline in a `FlatList` with no `keyboardShouldPersistTaps`, no `KeyboardAvoidingView`, and no `keyboardDismissMode`. Tapping outside the input on Android may not dismiss the keyboard; tapping a list item while the keyboard is open will require two taps.

**Fix:** Add `keyboardShouldPersistTaps="handled"` to the `FlatList`s in `projects.tsx`.

---

## P2 — Code Quality / Maintainability

### 9. `console.log`/`console.error` calls in production sync code
**Files:**
- `mobile/services/sync/service.ts:45, 53, 59, 74`
- `mobile/hooks/useForceUpdate.ts:57`
- `mobile/hooks/useNotificationsEnabled.ts:35, 54`
- `mobile/hooks/useNudgeNotifications.ts:58, 76, 131`
- `mobile/hooks/useTaskNotifications.ts:59, 77, 113`
- `mobile/contexts/AuthContext.tsx:143`

These all reach production builds. `console.log` in `sync/service.ts` logs task counts on every sync. None of these are guarded by `__DEV__` or routed through the `logger` utility (which ships to BetterStack). Debug noise in production also increases Metro/Logcat noise during development.

**Fix:** Replace `console.log` with `logger.info`/`logger.warn`/`logger.error` from `@shared/utils`. The `logger` utility is already integrated in `_layout.tsx` and wired to BetterStack.

---

### 10. `boxShadow` CSS string in `StyleSheet.create` — not a React Native API
**Files:**
- `mobile/components/TaskCard/index.tsx:114`
- `mobile/components/TaskTimerFloatingBar.tsx:125, 130`
- `mobile/components/FloatingBar.tsx:33, 88`
- `mobile/components/FloatingTabBar.tsx:149`
- `mobile/app/(screens)/add-task.tsx:578`
- `mobile/app/(screens)/edit-task.tsx:614`
- `mobile/app/(tabs)/_layout.tsx:18`

`boxShadow` is a web CSS property, not a React Native style property. It is silently ignored on Android/iOS. RN uses `elevation` (Android) and `shadowColor`/`shadowOffset`/`shadowOpacity`/`shadowRadius` (iOS) for shadows. The app likely has missing drop shadows on native.

**Fix:** Replace `boxShadow` strings with proper RN shadow props. For components that are used on both web and native, use a `Platform.select` or a shared shadow util.

---

### 11. Dead `error` state exported from `useTasks` is always `null`
**File:** `mobile/hooks/useTasks.ts:23, 297`
`const [error] = useState<{ message: string } | null>(null)` is exported and consumed by callers but is never set to a non-null value. This creates a false sense of error handling in consumers.

**Fix:** Either implement real error state (see P0 #2) or remove the export until it is implemented.

---

### 12. `addTask` in `useTasks` uses positional `INSERT INTO tasks VALUES (?,...)` with 19 hardcoded positions
**File:** `mobile/hooks/useTasks.ts:75–94`
The INSERT query uses positional `?` placeholders tied to a specific column order. Adding or removing a column from the SQLite schema requires updating both the schema definition and this positional list. A named-column INSERT (`INSERT INTO tasks (col1, col2, ...) VALUES (?, ?, ...)`) is less brittle and easier to audit.

**Fix:** Rewrite the INSERT to use explicit column names, matching the pattern already used in `bootstrapLocalDb` (`sync/service.ts:119–122`).

---

### 13. `view-task.tsx` still has an outdated JSDoc referencing `category` chip
**File:** `mobile/app/(screens)/view-task.tsx:79`
The JSDoc comment on `ViewTaskScreen` (line 79–86) mentions "category" in the description: "Displays task metadata (title, project, priority, category, tags, description)". The `category` field was removed in March 2026 (`20260308000001_drop_category_column.sql`). This is misleading documentation.

**Fix:** Remove "category" from the JSDoc description.

---

### 14. `eslint-disable-next-line react-hooks/exhaustive-deps` in `_layout.tsx` without justification
**File:** `mobile/app/_layout.tsx:89`
The auth redirect `useEffect` suppresses the exhaustive-deps warning. The deps array already includes `session`, `loading`, `segments`, and `path` — all the values used. The suppression comment appears to be a leftover from an earlier version. If the deps are complete, the suppression is unnecessary noise.

**Fix:** Remove the `eslint-disable` comment if the deps array is already correct. Add a comment explaining the intentional omission if it is needed.

---

## P3 — Minor / Polish

### 15. `handleRefresh` in analytics screen is not `useCallback`-wrapped
**File:** `mobile/app/(tabs)/analytics.tsx:119–123`
`handleRefresh` is a plain `async` function, not wrapped in `useCallback`. It is passed to `RefreshControl`'s `onRefresh` prop, which means a new function reference is created on every parent render, potentially causing unnecessary re-renders of `RefreshControl`.

**Fix:** Wrap in `useCallback([fetchAnalysis])`.

---

### 16. `TabButton` in `FloatingTabBar` has no `accessibilityRole` or `accessibilityLabel`
**File:** `mobile/components/FloatingTabBar.tsx:92`
`TabButton` renders a `Pressable` with no `accessibilityRole="button"` and no label. Screen readers will announce these as unlabeled interactive elements. The `AddTabButton` (line 103–112) has an `accessibilityLabel` but no `accessibilityRole`.

**Fix:** Add `accessibilityRole="tab"` and a descriptive `accessibilityLabel` (e.g. "Tasks", "Manage", "Insights", "Settings") to each `TabButton`. Add `accessibilityRole="button"` to `AddTabButton`.

---

### 17. `useNow` ticks every second on the view-task screen even when not running
**File:** `mobile/app/(screens)/view-task.tsx:114`
`const now = useNow(isRunning)` — this is correctly gated on `isRunning`. However, the `useNow` hook should be verified to not tick when its argument is `false`. If it ticks unconditionally, the view-task screen re-renders every second even for paused or completed tasks. (Verify in `shared/hooks/useNow.ts`.)

---

### 18. Segment control in `projects.tsx` has no `accessibilityRole` on toggle buttons
**File:** `mobile/app/(tabs)/projects.tsx:26–40`
The Projects/Tags segment toggle buttons have no `accessibilityRole` or `accessibilityState`. They should use `accessibilityRole="tab"` and `accessibilityState={{ selected: segment === 'projects' }}`.

---

## Summary Table

| # | Priority | Area | Issue |
|---|----------|------|-------|
| 1 | P0 | UX/Data | Task delete has no confirmation |
| 2 | P0 | Bug | `error` state in `useTasks` is dead; SQLite errors silently swallowed |
| 3 | P1 | Bug | `edit-task` uses `KeyboardAvoidingView` (known bad on Android) |
| 4 | P1 | Perf | `renderSectionHeader` not memoized, defeats `renderItem` useCallback |
| 5 | P1 | Perf | Main task `FlatList` missing `initialNumToRender`/`windowSize`/`removeClippedSubviews` |
| 6 | P1 | Ops | Sentry `tracesSampleRate: 1.0` in production |
| 7 | P1 | A11y | `TaskCardActions` Start/Pause/Finish buttons missing `accessibilityRole`/`accessibilityLabel` |
| 8 | P1 | UX | Projects/Tags screen FlatList missing `keyboardShouldPersistTaps` |
| 9 | P2 | Quality | `console.log/error/warn` in production paths — not routed through `logger` |
| 10 | P2 | Bug | `boxShadow` CSS string used in RN StyleSheet — silently ignored on native |
| 11 | P2 | Quality | Dead `error` export from `useTasks` always returns `null` |
| 12 | P2 | Quality | `addTask` INSERT uses fragile positional `?` placeholders |
| 13 | P2 | Docs | JSDoc on `view-task.tsx` still mentions removed `category` field |
| 14 | P2 | Quality | Unnecessary `eslint-disable` suppression in `_layout.tsx:89` |
| 15 | P3 | Perf | `handleRefresh` in analytics not `useCallback`-wrapped |
| 16 | P3 | A11y | `FloatingTabBar` tab buttons missing `accessibilityRole`/`accessibilityLabel` |
| 17 | P3 | Perf | Verify `useNow` does not tick when `isRunning=false` |
| 18 | P3 | A11y | Projects segment toggle buttons missing `accessibilityRole`/`accessibilityState` |
