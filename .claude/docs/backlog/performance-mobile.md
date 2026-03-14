# Performance & Best Practices (React Native)

> Prioritized audit against React/React Native best practices. Each item links to the affected file.

## P0 — Critical (fix soon)

_(none remaining)_

## P1 — High (address in next sprint)

_(none remaining)_

## P2 — Medium (schedule when feasible)

_(none remaining)_

## P3 — Low / Quick wins (can be cleaned up anytime)

- [ ] **[mobile] Migrate legacy `Animated` API to Reanimated v4** — `components/OTASplashOverlay.tsx`, `components/PriorityPicker.tsx`, `components/SegmentPicker.tsx`, `app/_layout.tsx`
      Reanimated v4 is already installed (`react-native-reanimated: ~4.2.1`) but unused. All current animations use the legacy JS-thread `Animated` API (mitigated by `useNativeDriver: true`). Low priority — animations are low-frequency and simple. Migrate if performance issues arise.

- [ ] **[mobile] Migrate to `expo-image`** — `components/OTASplashOverlay.tsx:28`
      Currently uses React Native's built-in `<Image>`. `expo-image` is a drop-in replacement with better caching and format support. Only one usage site; not urgent until image-heavy features are added.

- [ ] **[mobile] Consider FlashList for large task lists** — `components/TasksListView.tsx`
      Currently uses plain `FlatList`. If task lists grow beyond ~100 items, swap to `@shopify/flash-list` for windowing performance. Deferred — not actionable until list sizes grow.
