# Subscription Management UI Plan

> **Status: SHIPPED** (verified in repo, 2026-03-19). Checkbox tasks below are **archival** — preserve for implementation history; do not treat unchecked boxes as backlog.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Always show "Manage subscription" in settings; show purchase flow for free users and a management view (with cancel for recurring, without cancel for lifetime) for pro users on the `/upgrade` page.

**Architecture:** Lifetime is detected by `tier === 'pro'` AND `subscription_expires_at === null` (the webhook sets `null` for lifetime purchases when there is no `expiration_at_ms`). `useProfile` exposes `subscription_expires_at`. Upgrade flow composes `WebPaywall`, `useWebPaywall`, and manage/purchase subviews. `SettingsContent` shows "Manage subscription" for all tiers.

**Tech Stack:** Next.js 16 App Router, React 19, `@tanstack/react-query`, `@revenuecat/purchases-js`, Tailwind v4, Vitest

---

## File map (as implemented)

| File | Role |
|------|------|
| `shared/hooks/useProfile.tsx` | Selects `id, tier, subscription_expires_at, subscription_provider` |
| `shared/utils/tierGating.ts` | `isLifetime(tier, expiresAt)` |
| `web/app/(app)/upgrade/components/WebPaywall.tsx` | Compose paywall / management / purchase states |
| `web/app/(app)/upgrade/components/PaywallManageView.tsx` | Manage subscription copy + cancel / portal link |
| `web/app/(app)/upgrade/hooks/useWebPaywall.ts` | Offerings, purchases, lifetime detection, customer info |
| `web/components/SettingsContent.tsx` | "Manage subscription" link for all users |
| `web/lib/revenuecat.ts` | Web SDK configure + `getWebCustomerInfo` |
| `tests/unit/shared/utils/tierGating.test.ts` | `isLifetime` / `isPro` / limits |
| `tests/unit/web/hooks/useWebPaywall.test.ts` | Paywall hook behavior |

---

## Task 1: Expose `subscription_expires_at` from `useProfile`

**Files:**
- Modify: `shared/hooks/useProfile.tsx`

### Context

`fetchProfile` currently selects only `id, tier`. We need `subscription_expires_at` to distinguish lifetime (null) from recurring pro (ISO string).

The `UserProfile` interface already has the field as optional — we just need to start fetching it.

- [x] **Step 1: Update the SELECT query**

In `shared/hooks/useProfile.tsx`, change line 18:

```ts
// Before
.select('id, tier')

// After
.select('id, tier, subscription_expires_at')
```

- [x] **Step 2: Return the field from the hook**

The hook already returns `{ profile, tier, loading }`. `profile` includes the full `UserProfile` object which will now carry `subscription_expires_at`. No additional change needed to the return shape — callers access it via `profile?.subscription_expires_at`.

- [x] **Step 3: Verify TypeScript is happy**

```bash
npm run web:typecheck
```

Expected: no new errors.

- [x] **Step 4: Commit**

```bash
git add shared/hooks/useProfile.tsx
git commit -m "feat: fetch subscription_expires_at in useProfile"
```

---

## Task 2: Add `isLifetime` helper to `tierGating.ts`

**Files:**
- Modify: `shared/utils/tierGating.ts`
- Create: `tests/unit/shared/utils/tierGating.test.ts`

### Context

Lifetime detection rule: `tier === 'pro'` AND `subscription_expires_at` is `null` or `undefined`.
This is reliable because the RevenueCat webhook only sets `null` when there's no `expiration_at_ms` — which only happens for one-time lifetime purchases.

Note: lifetime is a limited-time offer (first N purchases only). This helper will stay correct even if no new lifetime users are added — existing ones still need the no-cancel path.

- [x] **Step 1: Write the failing test**

Create `tests/unit/shared/utils/tierGating.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { isPro, isLifetime, getTierLimits } from '@shared/utils/tierGating';

describe('isPro', () => {
  it('returns true for pro tier', () => {
    expect(isPro('pro')).toBe(true);
  });
  it('returns false for free tier', () => {
    expect(isPro('free')).toBe(false);
  });
  it('returns false for unknown tier', () => {
    expect(isPro('enterprise')).toBe(false);
  });
});

describe('isLifetime', () => {
  it('returns true when pro with null expires_at', () => {
    expect(isLifetime('pro', null)).toBe(true);
  });
  it('returns true when pro with undefined expires_at', () => {
    expect(isLifetime('pro', undefined)).toBe(true);
  });
  it('returns false when pro with a future expires_at (recurring)', () => {
    expect(isLifetime('pro', '2027-01-01T00:00:00Z')).toBe(false);
  });
  it('returns false when free with null expires_at', () => {
    expect(isLifetime('free', null)).toBe(false);
  });
  it('returns false when free with undefined expires_at', () => {
    expect(isLifetime('free', undefined)).toBe(false);
  });
});

describe('getTierLimits', () => {
  it('returns pro limits for pro tier', () => {
    expect(getTierLimits('pro').canExport).toBe(true);
  });
  it('falls back to free limits for unknown tier', () => {
    expect(getTierLimits('unknown').canExport).toBe(false);
  });
});
```

- [x] **Step 2: Run to confirm it fails**

```bash
npm run test:shared
```

Expected: FAIL — `isLifetime is not a function`

- [x] **Step 3: Add `isLifetime` to `tierGating.ts`**

Append to `shared/utils/tierGating.ts`:

```ts
/**
 * Returns true if the user has a lifetime (one-time) purchase.
 * Lifetime users are pro with no expiry date (null / undefined = no renewal).
 * Recurring pro subscribers have a non-null subscription_expires_at.
 */
export function isLifetime(tier: string, subscriptionExpiresAt: string | null | undefined): boolean {
  return tier === 'pro' && (subscriptionExpiresAt === null || subscriptionExpiresAt === undefined);
}
```

- [x] **Step 4: Run tests to confirm they pass**

```bash
npm run test:shared
```

Expected: all tests PASS.

- [x] **Step 5: Commit**

```bash
git add shared/utils/tierGating.ts tests/unit/shared/utils/tierGating.test.ts
git commit -m "feat: add isLifetime helper to tierGating"
```

---

## Task 3: Update `WebPaywall` with pro management and lifetime states

**Files:**
- Modify: `web/components/WebPaywall.tsx`

### Context

`WebPaywall` is currently shown at `/upgrade` for all users. Right now it just shows purchase options regardless of tier — confusing for existing subscribers.

New render logic (in order):
1. `!userId` → sign-in prompt (unchanged)
2. `success` → post-purchase success (unchanged)
3. `checkIsLifetime(tier, profile?.subscription_expires_at)` → lifetime member view (no cancel)
4. `tier === 'pro'` → recurring subscription view with cancel link
5. default → purchase form (unchanged)

For the cancel link: RevenueCat Billing's `CustomerInfo` has a `managementURL` property — a URL to their hosted customer portal where the user can cancel. Fetch it via the existing `getWebCustomerInfo` helper in `web/lib/revenuecat.ts`. If `managementURL` is null (e.g., non-RC-billing provider), fall back to a "contact support" message.

The top "Pro" badge in settings is in `SettingsContent.tsx` (not this component), so no change needed for that requirement here.

- [x] **Step 1: Add `useProfile` import and tier/expiresAt derivation**

At the top of `WebPaywall.tsx`, add the imports:

```ts
import { useProfile } from '@shared/hooks/useProfile';
// Import under alias to avoid shadowing the local `isLifetime` boolean declared
// inside the packages.map() callback further down in this file.
import { isLifetime as checkIsLifetime } from '@shared/utils/tierGating';
```

Inside `WebPaywall()`, after the existing `const queryClient = useQueryClient();` line, add:

```ts
const { tier, profile } = useProfile();
const expiresAt = profile?.subscription_expires_at ?? null;
const userIsLifetime = checkIsLifetime(tier, expiresAt);
const userIsRecurringPro = tier === 'pro' && !userIsLifetime;
```

- [x] **Step 2: Add a query for `managementURL` (recurring pro only)**

Below the existing `offerings` query, add:

```ts
const { data: customerInfo } = useQuery({
  queryKey: ['rc-customer-info', userId],
  // Use the existing helper from web/lib/revenuecat.ts — has error handling built in.
  queryFn: () => getWebCustomerInfo(userId!),
  enabled: !!userId && userIsRecurringPro,
  staleTime: 5 * 60 * 1000,
});
const managementUrl = customerInfo?.managementURL ?? null;
```

Also add `getWebCustomerInfo` to the import from `@/lib/revenuecat` (it's already exported there).

> `CustomerInfo.managementURL: string | null` is confirmed correct in `@revenuecat/purchases-js`.

- [x] **Step 3: Add the lifetime member render path**

After the `if (success)` block and before the `const loadError` declaration, insert:

```tsx
if (userIsLifetime) {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Lifetime
        </span>
        <h1 className="text-2xl font-bold text-white">You're a lifetime member</h1>
        <p className="text-text-secondary text-sm">
          You have permanent access to all Pro features. No subscription required.
        </p>
      </div>
      <ul className="space-y-2.5">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-white">
            <span className="text-primary text-base">✓</span>
            {f}
          </li>
        ))}
      </ul>
      <Link
        href="/"
        className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
        Go to app
      </Link>
    </div>
  );
}
```

- [x] **Step 4: Add the recurring pro management render path**

Directly after the lifetime block, insert:

```tsx
if (userIsRecurringPro) {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">Your subscription</h1>
        {expiresAt && (
          <p className="text-text-secondary text-sm">
            Renews {new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        )}
      </div>
      <ul className="space-y-2.5">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-white">
            <span className="text-primary text-base">✓</span>
            {f}
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-background-secondary p-5 space-y-3">
        <p className="text-sm font-semibold text-white">Manage subscription</p>
        {managementUrl ? (
          <a
            href={managementUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-secondary text-center hover:text-white hover:border-border-light transition">
            Cancel subscription
          </a>
        ) : (
          <p className="text-sm text-text-muted">
            To cancel, contact us at{' '}
            <a href="mailto:support@scopedin.app" className="text-primary hover:underline">
              support@scopedin.app
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
```

- [x] **Step 5: Typecheck**

```bash
npm run web:typecheck
```

Fix any type errors (likely around `customerInfo?.managementURL` if the property name doesn't match — check `CustomerInfo` type in the RC SDK).

- [x] **Step 6: Typecheck**

```bash
npm run web:typecheck
```

Fix any type errors before committing.

- [x] **Step 7: Commit**

```bash
git add web/components/WebPaywall.tsx
git commit -m "feat: add lifetime and subscription management views to WebPaywall"
```

> **Known edge case (no action needed):** After a successful recurring purchase, `handlePurchase` optimistically sets `tier: 'pro'` but does NOT set `subscription_expires_at`. This means `userIsLifetime` would briefly return `true` after purchase. This is harmless in practice because `setSuccess(true)` fires first, rendering the post-purchase success screen — which short-circuits before the lifetime/pro management branches. If the success screen is ever removed, revisit this.

---

## Task 4: Always show "Manage subscription" in `SettingsContent`

**Files:**
- Modify: `web/components/SettingsContent.tsx`

### Context

Currently at line 186, "Manage subscription" is wrapped in `{tier === 'pro' && (...)}`. The new behavior: always show it. The label and destination (`/upgrade`) are the same for all tiers — the `/upgrade` page now handles rendering the right thing for each tier.

- [x] **Step 1: Remove the `tier === 'pro'` guard**

In `web/components/SettingsContent.tsx`, replace lines 186–200:

```tsx
// Before
{tier === 'pro' && (
  <a
    href="/upgrade"
    className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
    Manage subscription
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
      />
    </svg>
  </a>
)}
```

```tsx
// After
<a
  href="/upgrade"
  className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
  Manage subscription
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
    />
  </svg>
</a>
```

- [x] **Step 2: Typecheck**

```bash
npm run web:typecheck
```

Expected: no errors.

- [x] **Step 3: Commit**

```bash
git add web/components/SettingsContent.tsx
git commit -m "feat: show Manage subscription link for all users in settings"
```

---

## Task 5: Run full test suite + PR

- [x] **Step 1: Run all tests**

```bash
npm test
```

Expected: all pass.

- [x] **Step 2: Run web typecheck**

```bash
npm run web:typecheck
```

- [x] **Step 3: Code review**

Invoke `superpowers:code-reviewer` agent before creating the PR.

- [x] **Step 4: Create PR**

Branch: `feat/subscription-management-ui`
Title: `feat: subscription management UI — always show manage link, add cancel/lifetime views`

---

## Behavior Summary

| Tier | Settings "Manage subscription" | `/upgrade` page |
|------|-------------------------------|-----------------|
| Free | ✅ Always visible → `/upgrade` | Purchase options (unchanged) |
| Pro (recurring) | ✅ Always visible → `/upgrade` | Renewal date + cancel link (via RC `managementURL`) |
| Pro (lifetime) | ✅ Always visible → `/upgrade` | Lifetime member badge, no cancel |

The top "Pro" badge in settings (lines 70–88 of `SettingsContent.tsx`) is unchanged.
