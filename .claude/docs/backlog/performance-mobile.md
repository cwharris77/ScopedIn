# Performance & Best Practices (React Native)

> Prioritized audit against React/React Native best practices. Each item links to the affected file.

## P0 — Critical (fix soon)

_(none remaining)_

## P1 — High (address in next sprint)

_(none remaining)_

## P2 — Medium (schedule when feasible)

_(none remaining)_

## P3 — Low / Quick wins (can be cleaned up anytime)

- [x] **[mobile] `@logtail/browser` used instead of `@logtail/js`** — `mobile/package.json:21`
      Fixed — mobile now uses `@logtail/js` with `Browser` export for universal compatibility.

- [ ] **[mobile] Consider FlashList for large task lists** — `components/TasksListView.tsx`
      Currently uses plain `FlatList`. If task lists grow beyond ~100 items, swap to `@shopify/flash-list` for windowing performance. Deferred — not actionable until list sizes grow.
