# CLAUDE.md — mobile

Expo SDK 55, React Native 0.83.2, React 19, NativeWind, Expo Router.

## Screen Structure

```
app/
  _layout.tsx      # Root layout — auth guard, OTA check, force update, Sentry
  (tabs)/          # Tab navigator (index, analytics, projects, settings)
  (screens)/       # Stack screens (add-task, edit-task, view-task, focus-session, upgrade)
  auth/            # Login, signup screens
```

## Offline-First Architecture

SQLite is the source of truth on device. Supabase is synced in the background.

- **`mobile/lib/db.ts`** — SQLite via `expo-sqlite`; `getDb()` uses a promise mutex — never call `openDatabaseAsync` directly
- **`mobile/hooks/useTasks.ts`** — writes to SQLite first (`synced=0`), then syncs
- **`mobile/hooks/useSyncStatus.ts`** — orchestrates push/pull on reconnect, foreground, 30s interval
- `bootstrapLocalDb` runs once on first launch to pull initial data

## Key Pitfalls

- **SecureStore 2KB limit on Android** — `mobile/lib/supabase.ts` uses chunked storage; never simplify this
- **Silent background refresh**: use `refetchTasks(true)` (silent mode) to avoid toggling global loading state
- **`getDb()` mutex** — concurrent calls before DB is open will all await the same promise; never add another `openDatabaseAsync` call
- **Reconnect guard**: `isConnected !== true` (not `=== false`) — catches `null → true` on cold start

## Styling

- NativeWind `className` only — no inline styles except for dynamic values
- Colors from `mobile/tailwind.config.js` — never hardcode hex
- Theme constants in `mobile/constants/` for non-Tailwind values

## Lists

Always use `FlatList` for lists of tasks — never `.map()` in a `ScrollView`. Extract `renderItem` and `ItemSeparatorComponent` to `useCallback` to prevent full re-renders.

## Toasts

```ts
import Toast from 'react-native-toast-message';
Toast.show({ type: 'error', text1: 'Something went wrong' });
```

Config in `mobile/components/ToastConfig.tsx`.

## OTA + Force Update

- `useOTAUpdate` — checks for update on launch, shows `OTASplashOverlay` while downloading
- `useForceUpdate` — reads `android_min_version` from `app_config` Supabase table
- To force a store update: bump `android_min_version` in Supabase dashboard (not in code)

## Notifications

- `mobile/hooks/focusNotifications.ts` — phase-boundary alerts via local notifications
- `mobile/hooks/useTaskNotifications.ts` — due date reminders
- `mobile/hooks/useNudgeNotifications.ts` — engagement nudges
- In-foreground notifications: `setupNotificationHandler` in `_layout.tsx`; `focus_boundary_chime` type suppresses banner, plays sound only

## Environment Variables

Expo public vars prefixed `EXPO_PUBLIC_`. Set via `eas env:create` (not `eas secret:create` — deprecated).
