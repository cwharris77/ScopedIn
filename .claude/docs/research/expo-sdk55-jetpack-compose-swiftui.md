# Expo SDK 55: Jetpack Compose & SwiftUI in React Native

> Research: How the new native UI APIs (@expo/ui) could be used in ScopedIn.  
> Date: 2026-03-17

---

## Summary

Expo SDK 55 ships **@expo/ui** — real native UI components from React Native:

- **Android**: Jetpack Compose (Material Design 3)
- **iOS**: SwiftUI
- **One codebase**: Same React components, platform-specific native rendering

ScopedIn is already on **Expo SDK 55** (`expo ~55.0.5`). The feature is **beta** for Jetpack Compose and requires **development builds** (not Expo Go). ScopedIn uses `expo-dev-client`, so it is compatible.

---

## What It Is (Not a JS Approximation)

| Platform | Technology | What You Get |
|----------|------------|--------------|
| Android | Jetpack Compose | Material Design 3 components, Compose modifiers, native rendering |
| iOS | SwiftUI | Native SwiftUI views, modifiers, native rendering |

Components are **1:1 mappings** to native views. No JavaScript-based layout engine for these — they render through the platform’s native UI toolkit.

---

## Installation & Requirements

```sh
npx expo install @expo/ui
```

- **Expo Go**: Not supported — use dev builds
- **ScopedIn**: Uses `expo-dev-client` → compatible
- **Status**: Jetpack Compose promoted to **beta** in SDK 55; SwiftUI available since SDK 54

---

## Core Concepts

### Host Container

All Compose/SwiftUI components must be wrapped in a `Host`:

```tsx
import { Host, Button } from '@expo/ui/jetpack-compose';

<Host matchContents>
  <Button onClick={() => alert('Saved!')}>Save changes</Button>
</Host>
```

- `matchContents`: Host sizes to its children (auto-size)
- `style={{ flex: 1 }}`: Host fills available space

### Platform-Specific Files

Use `.ios.tsx` and `.android.tsx` for platform-specific implementations:

- `TaskCardActions.ios.tsx` → SwiftUI (or keep RN)
- `TaskCardActions.android.tsx` → Jetpack Compose

Or use `Platform.OS` in a single file to branch.

### Modifiers (Jetpack Compose)

Modifiers replace style objects. Applied in order:

```tsx
import { paddingAll, fillMaxWidth, background, border, shadow } from '@expo/ui/jetpack-compose/modifiers';

<Button modifiers={[paddingAll(16), fillMaxWidth(), background('#087f8c')]}>
  <Text>Start</Text>
</Button>
```

Available: `paddingAll`, `padding`, `fillMaxWidth`, `fillMaxHeight`, `size`, `width`, `height`, `offset`, `background`, `border`, `shadow`, `clickable`, `roundedCorner`, etc.

---

## ScopedIn Integration Opportunities

### 1. TaskCardActions (Start / Pause / Finish)

**Current**: `Pressable` + `View` + `StyleSheet` (`mobile/components/TaskCard/TaskCardActions.tsx`)

**With Compose (Android)**:

- `Button` → primary (Start/Pause)
- `OutlinedButton` or `TextButton` → Finish
- `colors={{ containerColor: Colors.primary, contentColor: Colors.white }}` for brand
- `leadingIcon` / `trailingIcon` for play/pause/checkmark icons

**Benefits**: Native Material 3 ripple, touch feedback, accessibility.

### 2. FloatingTabBar (Add FAB)

**Current**: Custom `FloatingBar` + `Pressable` for add button (`mobile/components/FloatingTabBar.tsx`)

**With Compose (Android)**:

- `FloatingActionButton` (if available in @expo/ui)
- Or `Button` with `shape={Shape.RoundedCorner(...)}` for pill shape
- Native elevation and shadow

**Note**: Check @expo/ui for FAB availability; may need to stay in RN for now.

### 3. Add Task / Edit Task Forms

**Current**: `TextInput`, `Pressable`, `ScrollView` (`mobile/app/(screens)/add-task.tsx`)

**With Compose (Android)**:

- `Button` / `FilledTonalButton` for primary actions (Save, Suggest)
- `OutlinedButton` for secondary (Cancel)
- `TextField` for inputs (if available)
- Native keyboard handling and focus behavior

### 4. Bottom Tabs

**Separate**: SDK 55 also introduces **Native Tabs API** (Expo Router) — platform-native tab bars. ScopedIn uses a custom `FloatingTabBar`. Native Tabs could replace it for a more standard look, but that’s a different UX decision.

---

## Brand Alignment

ScopedIn theme (`shared/constants/colors.ts`):

- Primary: `#087f8c`
- Success: `#10b981`
- Warning: `#f59e0b`
- Danger: `#EF4444`
- Background: `#181922` (dark theme)

`@expo/ui` Button supports `colors`:

```tsx
<Button colors={{ containerColor: '#087f8c', contentColor: '#ffffff' }}>
  <Text>Start</Text>
</Button>
```

`Host` supports `colorScheme` for dynamic theming.

---

## Implementation Strategy

### Phase 1: Proof of Concept (Low Risk)

1. Add `@expo/ui` to `mobile/package.json`.
2. Create `TaskCardActions.android.tsx` using Compose `Button` / `OutlinedButton`.
3. Keep `TaskCardActions.tsx` (or `.ios.tsx`) as RN fallback for iOS.
4. Verify on Android dev build.

### Phase 2: Expand (If POC Succeeds)

- Add task forms: primary/secondary buttons
- FloatingTabBar add button (if FAB exists)
- Other high-touch surfaces

### Phase 3: SwiftUI (iOS)

- Add `TaskCardActions.ios.tsx` with SwiftUI equivalents.
- Use SwiftUI modifiers for layout and styling.

---

## Caveats & Considerations

| Item | Notes |
|------|------|
| **Alpha/Beta** | Jetpack Compose is beta; SwiftUI more mature. Expect API changes. |
| **Web** | @expo/ui targets native only. No web support — use RN fallback for web. |
| **NativeWind** | Compose/SwiftUI components don’t use Tailwind. Use modifiers or `colors` prop. |
| **Mixed trees** | Host can contain RN children; RN can contain Host. Mixing is supported. |
| **Stable target** | Expo UI targets stable release mid-2026. |

---

## Integration

This research is integrated into the [Zustand + MMKV + HeroUI plan](../plans/infrastructure/2026-03-17-zustand-mmkv-heroui-plan.md) as **Phase 2b** — an optional path for native Jetpack Compose / SwiftUI components without migrating the styling stack.

---

## References

- [Expo UI Overview](https://docs.expo.dev/versions/latest/sdk/ui/)
- [Jetpack Compose](https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/)
- [Jetpack Compose Modifiers](https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/modifiers/)
- [Jetpack Compose Button](https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/button/)
- [SwiftUI](https://docs.expo.dev/versions/latest/sdk/ui/swift-ui/)
- [Expo SDK 55 Changelog](https://expo.dev/changelog/sdk-55)
- [WikiReader Demo](https://github.com/expo/wiki-reader) — Example app built with @expo/ui
