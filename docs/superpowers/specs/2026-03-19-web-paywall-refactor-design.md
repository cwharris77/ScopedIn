# WebPaywall Refactor Design

**Date:** 2026-03-19
**Scope:** Split `web/components/WebPaywall.tsx` into a hook + focused view components, colocated with the upgrade page.

---

## Problem

`web/components/WebPaywall.tsx` is ~320 lines and mixes three concerns:
- Data fetching and state (RC offerings, customer info query, purchase handler)
- Routing logic (which of 4 view states to render)
- Presentation (4 distinct screens: success, lifetime, manage, purchase)

It is only used by `web/app/(app)/upgrade/page.tsx`, so it violates the colocation rule and lives in the wrong place.

---

## Target Structure

```
web/app/(app)/upgrade/
  page.tsx                        ← unchanged
  hooks/
    useWebPaywall.ts              ← all state + data fetching
  components/
    WebPaywall.tsx                ← thin orchestrator (~20 lines)
    PaywallSuccessView.tsx        ← success screen (post-purchase redirect)
    PaywallLifetimeView.tsx       ← lifetime member view
    PaywallManageView.tsx         ← manage/cancel for recurring pro subscribers
    PaywallPurchaseView.tsx       ← package selector + subscribe button
    PaywallPackageCard.tsx        ← individual package option button
```

`web/lib/revenuecat.ts` stays in `web/lib/` (general utility, not page-specific).
Old `web/components/WebPaywall.tsx` is deleted.
`web/app/(app)/upgrade/page.tsx` import path updates to new location.

---

## Hook: `useWebPaywall.ts`

Owns:
- State: `offerings`, `selectedPkg`, `loading`, `purchasing`, `error`, `success` (initialized from `?success=true` search param)
- `useMountEffect` for RC offerings fetch — calls `configureRevenueCatWeb(userId)` at mount time; `userId` may be `null` if auth hasn't resolved yet — this is intentional existing behavior, do not add a reactive dependency
- `useQuery` for `getWebCustomerInfo` (enabled: `!!userId && userIsRecurringPro && !profileLoading`, `staleTime: 5 * 60 * 1000`)
- `handlePurchase` callback
- Derived values: `managementUrl`, `userIsLifetime`, `userIsRecurringPro`, `packages`, `expiresAt`

Returns a single object consumed by `WebPaywall.tsx`.

---

## Components

| Component | Inputs | Responsibility |
|-----------|--------|----------------|
| `WebPaywall` | none (uses hook) | Orchestrator — picks which view renders |
| `PaywallSuccessView` | none | Static success screen with link to `/` |
| `PaywallLifetimeView` | none | Static lifetime member screen |
| `PaywallManageView` | `managementUrl`, `expiresAt` | Renewal date + manage/cancel link; `getCancelContent` moves inline as a local function |
| `PaywallPurchaseView` | `packages`, `selectedPkg`, `onSelect`, `onPurchase`, `purchasing`, `loading`, `error`, `userId` | Package list + buy button |
| `PaywallPackageCard` | `pkg`, `selected`, `onSelect` | Single package option button |

`PRO_FEATURES` constant moves to `web/app/(app)/upgrade/constants.ts` and is imported by the three views that render it.

---

## Data Flow

```
useWebPaywall
  └── WebPaywall (orchestrator)
        ├── PaywallSuccessView
        ├── PaywallLifetimeView
        ├── PaywallManageView
        └── PaywallPurchaseView
              └── PaywallPackageCard (×N)
```

---

## What Does Not Change

- Visual output is identical — pure refactor, no behavior changes
- `web/lib/revenuecat.ts` is untouched
- RC purchase flow, success URL handling, and management URL logic are unchanged

---

## Testing

- `useWebPaywall.ts` is unit-testable: mock `@revenuecat/purchases-js`, `useProfile`, `useAuth`, and `@tanstack/react-query`; assert state transitions for loading, error, purchase success, and purchase cancel
- View components are presentational and have no logic — no unit tests required for them
