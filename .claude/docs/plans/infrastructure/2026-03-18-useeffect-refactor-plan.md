# useEffect Refactor Plan

> **Status:** Active  
> **Created:** 2026-03-18  
> **Phase 1:** 2026-03-18 — useMountEffect + eslint-disable applied; lint passes  
> **Related:** ESLint `no-restricted-syntax` on `useEffect`, `.claude/rules/react-hooks-policy.md`, [Alvin Sng's pattern](https://gist.github.com/alvinsng/5dd68c6ece355dbdbd65340ec2927b1d)

## Goal

Eliminate or justify every `useEffect` in the codebase. The lint rule bans `useEffect` unless absolutely necessary. Each usage must either be refactored to a preferred pattern or replaced with `useMountEffect` from `@shared/hooks/useMountEffect` for one-time external sync on mount.

## Strategy

1. **Phase 1:** Add `eslint-disable` to legitimate external-sync use cases so lint passes.
2. **Phase 2:** Refactor data-loading and derived-state use cases to React Query, derived values, or event handlers.
3. **Phase 3:** Refactor focus, animation, and form-sync use cases where possible.

## Inventory (source code only)

### Web

| File | Use | Category | Action |
|------|-----|----------|--------|
| `web/app/(app)/admin/layout.tsx` | Redirect to admin check | Auth redirect | Phase 2: move to loader or middleware |
| `web/app/(app)/manage/projects-section.tsx` | Load projects | Data loading | Phase 2: React Query |
| `web/app/(app)/manage/tags-section.tsx` | Load tags | Data loading | Phase 2: React Query |
| `web/app/auth/set-password/components/SetPasswordClient.tsx` | Auth redirect | Auth redirect | Phase 2: loader or redirect in handler |
| `web/app/forgot-password/page.tsx` | Auth redirect | Auth redirect | Phase 2: loader or redirect in handler |
| `web/app/global-error.tsx` | Error reporting | External sync | Phase 1: add disable (Sentry/reporting) |
| `web/components/AddTaskModal.tsx` | Focus input after open | Focus | Phase 3: callback ref or `requestAnimationFrame` in open handler |
| `web/components/AuthHashErrorHandler.tsx` | Handle hash error | Auth redirect | Phase 2: event handler |
| `web/components/EditTaskContent.tsx` | Form sync | Derived state | Phase 2: derive during render |
| `web/components/LoggerIntegration.tsx` | PostHog init | External sync | Phase 1: add disable |
| `web/components/SegmentPicker.tsx` | Form sync | Derived state | Phase 2: derive during render |
| `web/components/TagCreatePopover.tsx` | Focus input | Focus | Phase 3: callback ref |
| `web/contexts/AuthContext.tsx` | Supabase auth listener | External sync | Phase 1: add disable |
| `web/hooks/useIsAdmin.ts` | Fetch admin status | Data loading | Phase 2: React Query |
| `web/hooks/useViewTask.ts` | Fetch task | Data loading | Phase 2: React Query |
| `web/lib/posthog.tsx` | PostHog init + identify | External sync | Phase 1: add disable |

### Mobile

| File | Use | Category | Action |
|------|-----|----------|--------|
| `mobile/app/_layout.tsx` | Auth redirect, PostHog screen/identify/logger, SplashScreen, notifications, OTA overlay | Mixed | Phase 1: add disables for external sync; Phase 2: auth redirect to router |
| `mobile/app/(screens)/add-task.tsx` | Form sync | Derived state | Phase 2: derive during render |
| `mobile/app/(tabs)/analytics.tsx` | Load data | Data loading | Phase 2: React Query |
| `mobile/app/auth/callback.tsx` | Auth redirect | Auth redirect | Phase 2: redirect in handler |
| `mobile/app/auth/reset-password.tsx` | Auth redirect | Auth redirect | Phase 2: redirect in handler |
| `mobile/components/AccuracyTrendChart.tsx` | Chart resize/subscription | External sync | Phase 1: add disable (ResizeObserver or similar) |
| `mobile/components/OTASplashOverlay.tsx` | Animation | Animation | Phase 1 or 3: evaluate |
| `mobile/components/TaskCard/TaskCardInfoGrid.tsx` | Form sync | Derived state | Phase 2: derive during render |
| `mobile/components/Timer.tsx` | Interval | Timer | Phase 2: use shared `useNow` / `useElapsedSeconds` |
| `mobile/contexts/AuthContext.tsx` | Supabase auth listener | External sync | Phase 1: add disable |
| `mobile/contexts/TasksContext.tsx` | Task fetch | Data loading | Phase 2: React Query or existing hook |
| `mobile/hooks/useForceUpdate.ts` | Fetch app config | Data loading | Phase 1: add disable (external config) |
| `mobile/hooks/useNetworkState.ts` | NetInfo subscription | External sync | Phase 1: add disable |
| `mobile/hooks/useNotificationsEnabled.ts` | Native permission check | External sync | Phase 1: add disable |
| `mobile/hooks/useNow.ts` | setInterval for clock | External sync | Phase 1: add disable (timer) |
| `mobile/hooks/useOTAUpdate.ts` | expo-updates check | External sync | Phase 1: add disable |

### Shared

| File | Use | Category | Action |
|------|-----|----------|--------|
| `shared/hooks/useCalendarColorMode.ts` | Load from AsyncStorage | Storage sync | Phase 2: `useSyncExternalStore` or load in parent |

## Phase 1: Replace with useMountEffect (unblock lint)

For files that legitimately sync with external systems on mount, replace `useEffect` with `useMountEffect`:

```ts
import { useMountEffect } from '@shared/hooks/useMountEffect';

useMountEffect(() => {
  posthog.init(key, { ... });
  return () => posthog.shutdown();
});
```

**Files for Phase 1:**

- `web/app/global-error.tsx` — Sentry/error reporting
- `web/components/LoggerIntegration.tsx` — PostHog SDK
- `web/contexts/AuthContext.tsx` — Supabase auth state
- `web/lib/posthog.tsx` — PostHog init + identify (2 effects)
- `mobile/app/_layout.tsx` — PostHog, SplashScreen, notifications, logger (multiple effects)
- `mobile/components/AccuracyTrendChart.tsx` — chart subscription
- `mobile/components/OTASplashOverlay.tsx` — animation
- `mobile/contexts/AuthContext.tsx` — Supabase auth state
- `mobile/hooks/useForceUpdate.ts` — app config fetch
- `mobile/hooks/useNetworkState.ts` — NetInfo
- `mobile/hooks/useNotificationsEnabled.ts` — native permissions
- `mobile/hooks/useNow.ts` — setInterval for live clock (may need different pattern — runs when `isRunning`)
- `mobile/hooks/useOTAUpdate.ts` — expo-updates

**Note:** Effects with dependencies (e.g. auth redirect that runs when `session` changes) cannot use `useMountEffect`. Those need refactoring (Phase 2) or `eslint-disable-next-line` with a comment.

## Phase 2: Refactor data loading and derived state

- Replace `useEffect` + fetch with React Query (`useQuery`, `useMutation`).
- Replace `useEffect` syncing state from props with `useMemo` or computation during render.
- Move auth redirects to loaders, router guards, or event handlers.

## Phase 3: Refactor focus and animation

- Replace `useEffect` for focus with `useRef` + focus in the handler that opens the modal.
- Evaluate animation effects — some may need `useEffect` for imperative APIs.

## Ticket breakdown (suggested)

1. **Phase 1 ticket:** Add eslint-disable to all legitimate external-sync use cases. Run `npm run fix-all` and verify lint passes.
2. **Phase 2a:** Refactor web data loading (admin layout, projects-section, tags-section, useIsAdmin, useViewTask).
3. **Phase 2b:** Refactor mobile data loading (TasksContext, analytics).
4. **Phase 2c:** Refactor auth redirects (web + mobile).
5. **Phase 2d:** Refactor derived state (EditTaskContent, SegmentPicker, add-task, TaskCardInfoGrid).
6. **Phase 3:** Refactor focus (AddTaskModal, TagCreatePopover) and shared useCalendarColorMode.

## References

- `.claude/rules/react-hooks-policy.md` — when useEffect is acceptable
- `web/.claude/skills/posthog-integration-nextjs-app-router/SKILL.md` — PostHog without useEffect for events
- `mobile/.claude/skills/posthog-integration-expo/SKILL.md` — PostHog screen tracking (useEffect acceptable for SDK init)
