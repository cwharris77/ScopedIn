# Native UI Backlog

Issues found by auditing against Expo building-native-ui guidelines. Prioritized highest to lowest.

---

## P1 — High (fix soon)

### 1. Replace Platform.select shadow patterns with CSS boxShadow

[x] Already fixed — all files use `boxShadow` CSS prop.

---

### 2. AsyncStorage is a removed RN module

[x] Already fixed — `mobile/app/(tabs)/index.tsx` uses `expo-secure-store`.

---

## P2 — Medium (address next sprint)

### 3. Missing `contentInsetAdjustmentBehavior="automatic"` on FlatList and ScrollViews

[x] Fixed — added to `TasksListView.tsx` FlatList, `DayView.tsx`, `TaskDetailSheet.tsx`, `analytics.tsx` ScrollViews.

---

### 4. `Dimensions.get()` instead of `useWindowDimensions`

[x] Fixed — `FilterBar.tsx` now uses `useWindowDimensions`.

---

### 5. Hardcoded hex colors (should use theme constants)

[x] Partially fixed — `FilterBar.tsx` priority colors now use `Colors.lowPriority/mediumPriority/highPriority`. `FloatingTabBar.tsx` `#000` already removed (uses boxShadow). `DatePicker.tsx` rgba overlays left as-is (no theme color for semi-transparent overlays).

---

### 6. Email text not selectable

[x] Fixed — `settings.tsx` email `<Text>` now has `selectable` prop.

---

## P3 — Low (polish)

### 7. `fontVariant` array syntax (should be a string)

Not actionable — RN TypeScript types require `FontVariant[]`, string form causes TS error. Array form kept.

---

### 8. Missing Stack.Screen titles

[x] Fixed — `(screens)/_layout.tsx` add-task and edit-task now have titles. Auth screens intentionally use `headerShown: false` so titles are irrelevant.

---

### 9. `router.push()` used instead of `<Link href>`

Minor pattern preference — `<Link>` is preferred for declarative navigation and enables Link.Preview.

- `mobile/app/(auth)/index.tsx:28`
- `mobile/app/(tabs)/_calendar/CalendarView.tsx:93–95`
