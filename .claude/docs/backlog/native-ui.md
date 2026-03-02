# Native UI Backlog

Issues found by auditing against Expo building-native-ui guidelines. Prioritized highest to lowest.

---

## P1 — High (fix soon)

### 1. Replace Platform.select shadow patterns with CSS boxShadow

Legacy `shadowColor`/`shadowOffset`/`shadowOpacity`/`shadowRadius`/`elevation` must be replaced with the `boxShadow` style prop.

- `mobile/app/(screens)/add-task.tsx:410–420`
- `mobile/app/(screens)/edit-task.tsx:581–591`
- `mobile/components/FloatingTabBar.tsx:141–151, 187–197`
- `mobile/components/TaskCard/index.tsx:98–108`
- `mobile/app/(tabs)/_layout.tsx:18` — `elevation: 0`

**Fix:** Replace all `Platform.select` shadow blocks with e.g. `{ boxShadow: '0 8px 16px rgba(8, 127, 140, 0.3)' }`.

---

### 2. AsyncStorage is a removed RN module

- `mobile/app/(tabs)/index.tsx:5, 28–29` — imports and uses `@react-native-async-storage/async-storage`

**Fix:** Replace with `expo-secure-store` or a context-based persistence layer. Note: SecureStore has a 2 KB limit on Android — see `mobile/lib/supabase.ts` for chunked storage pattern.

---

## P2 — Medium (address next sprint)

### 3. Missing `contentInsetAdjustmentBehavior="automatic"` on FlatList and ScrollViews

Required on all FlatList, SectionList, and ScrollView components for proper safe area handling.

- `mobile/components/TasksListView.tsx:188–224` — FlatList missing the prop
- `mobile/app/(tabs)/_calendar/DayView.tsx` — ScrollView missing the prop
- `mobile/app/(tabs)/_calendar/TaskDetailSheet.tsx` — ScrollView missing the prop
- `mobile/app/(tabs)/analytics.tsx:135–143` — ScrollView missing the prop

**Fix:** Add `contentInsetAdjustmentBehavior="automatic"` to each.

---

### 4. `Dimensions.get()` instead of `useWindowDimensions`

- `mobile/components/FilterBar.tsx:11, 60`

**Fix:**
```tsx
const { height } = useWindowDimensions();
const popoverMaxHeight = height * 0.5;
```

---

### 5. Hardcoded hex colors (should use theme constants)

- `mobile/components/FilterBar.tsx:17–20` — priority colors `'#10b981'`, `'#f59e0b'`, `'#EF4444'` defined inline
- `mobile/components/DatePicker.tsx:167, 360` — `'rgba(0,0,0,0.5)'`, `'rgba(0,0,0,0.3)'`
- `mobile/components/FloatingTabBar.tsx:143` — `'#000'` for shadowColor

**Fix:** Import from `@/constants/colors` or define in the theme constants file.

---

### 6. Email text not selectable

- `mobile/app/(tabs)/settings.tsx:196` — user email displayed without `selectable` prop

**Fix:** `<Text selectable>{session?.user.email ?? 'Not signed in'}</Text>`

---

## P3 — Low (polish)

### 7. `fontVariant` array syntax (should be a string)

- `mobile/components/TaskCard/TaskCardInfoGrid.tsx:127` — `fontVariant: ['tabular-nums']`

**Fix:** `fontVariant: 'tabular-nums'`

---

### 8. Missing Stack.Screen titles

Some layouts define screens without `options={{ title: '...' }}`, which means no navigation stack title is set.

- `mobile/app/(auth)/_layout.tsx` — sign-in, password, sign-up screens all missing titles
- `mobile/app/(screens)/_layout.tsx:6–7` — add-task and edit-task missing titles

**Fix:**
```tsx
<Stack.Screen name="add-task" options={{ title: 'Add Task' }} />
<Stack.Screen name="edit-task" options={{ title: 'Edit Task' }} />
```

---

### 9. `router.push()` used instead of `<Link href>`

Minor pattern preference — `<Link>` is preferred for declarative navigation and enables Link.Preview.

- `mobile/app/(auth)/index.tsx:28`
- `mobile/app/(tabs)/_calendar/CalendarView.tsx:93–95`
