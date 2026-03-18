# Expo Router: NativeTabs — Future Direction

> Research: Whether NativeTabs could replace the current custom JS tab bar in ScopedIn.
> Date: 2026-03-18
> Source: https://expo.dev/blog/expo-router-v55-more-native-navigation-more-powerful-web

---

## What It Is

`NativeTabs` is a new component in Expo Router v55 that renders platform-native tab bars:
- **Android**: Material Design 3 with dynamic colors (auto-adapts to user's wallpaper)
- **iOS**: Native UITabBar with optional bottom accessory (iOS 26+)

Uses Material Symbols on Android (`md` prop) and SF Symbols on iOS (`sf` prop) — no icon library needed.

---

## Why Not Now

### Floating/centered tab bar not possible
NativeTabs is fixed to the platform's standard bottom position. There are no layout or position props. ScopedIn's current floating pill-style tab bar requires the JS-based `<Tabs>` component with a custom `tabBar` render prop.

### Brand colors are limited
- `tintColor` and `labelStyle.color` are available, so `#087f8c` teal can be applied to selected state.
- Android's MD3 dynamic colors may override based on user wallpaper.
- iOS liquid glass background adapts on its own — not fully controllable.

### Liquid glass is forced on iOS 18+
It's automatic and cannot be disabled. Only minor adjustments available (`disableTransparentOnScrollEdge`, `minimizeBehavior`).

### API is still pre-stable
The Expo team explicitly says "full support across all platforms" is still in progress and aims to mark it stable in the next release. The API already broke once between SDK 54 → 55.

---

## When to Revisit

- After Expo marks NativeTabs as **stable** (likely SDK 56+)
- If ScopedIn ever pivots toward a fully platform-native look (dropping the custom floating tab bar)
- If targeting iOS and wanting to use the bottom accessory for a mini timer widget above the tab bar

---

## Verdict

**Hold.** The custom JS tab bar gives full control over the floating/centered design and brand colors. NativeTabs is the right tool for apps that want to look 100% platform-native, not apps with a custom design system. Revisit when stable.
