# WebPaywall Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `web/components/WebPaywall.tsx` into a hook + focused view components colocated with the upgrade page, with no behavior changes.

**Architecture:** Extract all state and data fetching into `useWebPaywall.ts`. `WebPaywall.tsx` becomes a thin orchestrator that picks which of 4 view components to render. All files move to `web/app/(app)/upgrade/` since they're only used there.

**Tech Stack:** Next.js 16 App Router, `@revenuecat/purchases-js`, `@tanstack/react-query`, `useMountEffect`, TypeScript strict

---

## File Map

| Action | Path | Responsibility |
|--------|------|----------------|
| Create | `web/app/(app)/upgrade/constants.ts` | `PRO_FEATURES` array |
| Create | `web/app/(app)/upgrade/hooks/useWebPaywall.ts` | All state, data fetching, purchase handler |
| Create | `web/app/(app)/upgrade/components/WebPaywall.tsx` | Thin orchestrator |
| Create | `web/app/(app)/upgrade/components/PaywallSuccessView.tsx` | Static success screen |
| Create | `web/app/(app)/upgrade/components/PaywallLifetimeView.tsx` | Lifetime member view |
| Create | `web/app/(app)/upgrade/components/PaywallManageView.tsx` | Manage/cancel for recurring pro |
| Create | `web/app/(app)/upgrade/components/PaywallPurchaseView.tsx` | Package selector + buy button |
| Create | `web/app/(app)/upgrade/components/PaywallPackageCard.tsx` | Single package option button |
| Modify | `web/app/(app)/upgrade/page.tsx` | Update import path |
| Delete | `web/components/WebPaywall.tsx` | Replaced by colocated version |
| Create | `tests/unit/web/hooks/useWebPaywall.test.ts` | Hook unit tests |

---

## Task 1: Branch + directory structure

**Files:** none yet

- [ ] **Create feature branch**

```bash
git checkout -b refactor/web-paywall-split
```

- [ ] **Create directories**

```bash
mkdir -p web/app/\(app\)/upgrade/hooks
mkdir -p web/app/\(app\)/upgrade/components
```

- [ ] **Commit**

```bash
git commit --allow-empty -m "chore: start WebPaywall refactor"
```

---

## Task 2: Extract PRO_FEATURES constant

**Files:**
- Create: `web/app/(app)/upgrade/constants.ts`

- [ ] **Create constants file**

```ts
// web/app/(app)/upgrade/constants.ts

export const PRO_FEATURES = [
  'Higher AI insights usage limit',
  'Advanced analytics by project & tag (coming soon)',
  'CSV / JSON data export',
  'Custom accent colors (coming soon)',
  'Shareable stat cards (coming soon)',
  'Advanced recurring patterns (coming soon)',
  'Focus / Pomodoro timer (coming soon)',
  'Google Calendar sync (coming soon)',
] as const;
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/constants.ts
git commit -m "refactor: extract PRO_FEATURES to upgrade/constants.ts"
```

---

## Task 3: Write failing tests for useWebPaywall

**Files:**
- Create: `tests/unit/web/hooks/useWebPaywall.test.ts`

- [ ] **Create test file**

```ts
// tests/unit/web/hooks/useWebPaywall.test.ts

import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createQueryWrapper } from '../../../helpers/queryWrapper';
import { useWebPaywall } from '@/app/(app)/upgrade/hooks/useWebPaywall';

// --- Mocks ---

vi.mock('next/navigation', () => ({
  useSearchParams: vi.fn(() => ({ get: (k: string) => (k === 'success' ? null : null) })),
}));

const mockSession = { user: { id: 'user-123' } };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({ session: mockSession })),
}));

const mockProfile = {
  tier: 'free' as const,
  profile: { subscription_expires_at: null, subscription_provider: null },
  loading: false,
};
vi.mock('@shared/hooks/useProfile', () => ({
  useProfile: vi.fn(() => mockProfile),
}));

vi.mock('@shared/utils/tierGating', () => ({
  isLifetime: vi.fn(() => false),
}));

const mockOfferings = {
  current: {
    availablePackages: [
      { identifier: 'annual_pro', webBillingProduct: { currentPrice: { formattedPrice: '$39.99' } } },
      { identifier: 'monthly_pro', webBillingProduct: { currentPrice: { formattedPrice: '$4.99' } } },
    ],
  },
};

const mockRcInstance = {
  getOfferings: vi.fn().mockResolvedValue(mockOfferings),
  purchase: vi.fn().mockResolvedValue({}),
};

vi.mock('@/lib/revenuecat', () => ({
  configureRevenueCatWeb: vi.fn(() => mockRcInstance),
  getWebCustomerInfo: vi.fn().mockResolvedValue(null),
}));

vi.mock('@shared/hooks/useMountEffect', () => ({
  useMountEffect: vi.fn((fn: () => void) => fn()),
}));

// --- Tests ---

describe('useWebPaywall', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRcInstance.getOfferings.mockResolvedValue(mockOfferings);
    mockRcInstance.purchase.mockResolvedValue({});
  });

  it('initializes with loading state', () => {
    mockRcInstance.getOfferings.mockReturnValue(new Promise(() => {})); // never resolves
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    expect(result.current.loading).toBe(true);
  });

  it('loads offerings and auto-selects annual package', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.packages).toHaveLength(2);
    expect(result.current.selectedPkg?.identifier).toBe('annual_pro');
  });

  it('falls back to first package when no annual package exists', async () => {
    mockRcInstance.getOfferings.mockResolvedValue({
      current: {
        availablePackages: [
          { identifier: 'monthly_pro', webBillingProduct: { currentPrice: { formattedPrice: '$4.99' } } },
        ],
      },
    });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.selectedPkg?.identifier).toBe('monthly_pro');
  });

  it('sets error when offerings fetch fails', async () => {
    mockRcInstance.getOfferings.mockRejectedValue(new Error('Network error'));
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Network error');
  });

  it('sets error when no packages are available', async () => {
    mockRcInstance.getOfferings.mockResolvedValue({ current: { availablePackages: [] } });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeTruthy();
  });

  it('sets success=true when ?success=true is in URL', async () => {
    const { useSearchParams } = await import('next/navigation');
    vi.mocked(useSearchParams).mockReturnValue({ get: (k: string) => (k === 'success' ? 'true' : null) } as ReturnType<typeof useSearchParams>);
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    expect(result.current.success).toBe(true);
  });

  it('handlePurchase sets success on completion', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.success).toBe(true);
  });

  it('handlePurchase sets error on non-cancel failure', async () => {
    mockRcInstance.purchase.mockRejectedValue({ errorCode: 99, message: 'Card declined' });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.error).toBe('Card declined');
    expect(result.current.success).toBe(false);
  });

  it('handlePurchase does not set error when user cancels (errorCode 1)', async () => {
    mockRcInstance.purchase.mockRejectedValue({ errorCode: 1, message: 'User cancelled' });
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.handlePurchase();
    });
    expect(result.current.error).toBeNull();
    expect(result.current.success).toBe(false);
  });

  it('returns userIsLifetime=false and userIsRecurringPro=false for free users', async () => {
    const { result } = renderHook(() => useWebPaywall(), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.userIsLifetime).toBe(false);
    expect(result.current.userIsRecurringPro).toBe(false);
  });
});
```

- [ ] **Run tests — expect failure (hook doesn't exist yet)**

```bash
npm run test:web -- useWebPaywall
```

Expected: FAIL — cannot find module `@/app/(app)/upgrade/hooks/useWebPaywall`

---

## Task 4: Implement useWebPaywall hook

**Files:**
- Create: `web/app/(app)/upgrade/hooks/useWebPaywall.ts`

- [ ] **Create hook**

```ts
// web/app/(app)/upgrade/hooks/useWebPaywall.ts
'use client';

import { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { configureRevenueCatWeb, getWebCustomerInfo } from '@/lib/revenuecat';
import { isLifetime as checkIsLifetime } from '@shared/utils/tierGating';
import { logger } from '@shared/utils';
import type { Offerings, Package } from '@revenuecat/purchases-js';

export interface WebPaywallState {
  // View routing
  success: boolean;
  userIsLifetime: boolean;
  userIsRecurringPro: boolean;
  // Manage view
  managementUrl: string | null;
  expiresAt: string | null;
  // Purchase view
  packages: Package[];
  selectedPkg: Package | null;
  setSelectedPkg: (pkg: Package) => void;
  loading: boolean;
  purchasing: boolean;
  error: string | null;
  userId: string | null;
  handlePurchase: () => Promise<void>;
}

export function useWebPaywall(): WebPaywallState {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const { tier, profile, loading: profileLoading } = useProfile();
  const expiresAt = profile?.subscription_expires_at ?? null;
  const userIsLifetime = checkIsLifetime(tier, expiresAt);
  const userIsRecurringPro = tier === 'pro' && !userIsLifetime;

  const searchParams = useSearchParams();
  const [offerings, setOfferings] = useState<Offerings | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<Package | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(() => searchParams.get('success') === 'true');

  const { data: customerInfo } = useQuery({
    queryKey: ['rc-customer-info', userId],
    queryFn: () => getWebCustomerInfo(userId!),
    enabled: !!userId && userIsRecurringPro && !profileLoading,
    staleTime: 5 * 60 * 1000,
  });

  const managementUrl =
    customerInfo?.managementURL ?? process.env.NEXT_PUBLIC_SUBSCRIPTION_MANAGEMENT_URL ?? null;

  if (userIsRecurringPro && customerInfo !== undefined) {
    logger.info('[WebPaywall] managementUrl', {
      fromCustomerInfo: customerInfo?.managementURL ?? null,
      fromEnv: process.env.NEXT_PUBLIC_SUBSCRIPTION_MANAGEMENT_URL ?? null,
      final: managementUrl,
      subscriptionProvider: profile?.subscription_provider ?? null,
    });
  }

  // Note: userId may be null if auth hasn't resolved yet — this is intentional.
  // Do not add userId as a reactive dependency; RC is configured once at mount.
  useMountEffect(() => {
    const rc = configureRevenueCatWeb(userId);
    if (!rc) {
      setError(
        'RevenueCat is not configured. Set NEXT_PUBLIC_REVENUECAT_API_KEY to your Web Billing Public API key.',
      );
      setLoading(false);
      return;
    }
    rc.getOfferings()
      .then((o) => {
        setOfferings(o);
        if (!o.current?.availablePackages?.length) {
          setError(
            'No offerings configured. In RevenueCat: add Web Billing products to entitlements and offerings.',
          );
        }
        const annual = o.current?.availablePackages.find((p) => p.identifier.includes('annual'));
        setSelectedPkg(annual ?? o.current?.availablePackages[0] ?? null);
      })
      .catch((e) => {
        setError(e?.message ?? 'Unable to load pricing. Please try again.');
      })
      .finally(() => setLoading(false));
  });

  const handlePurchase = useCallback(async () => {
    if (!selectedPkg || !userId) return;
    const rc = configureRevenueCatWeb(userId);
    if (!rc) return;
    setPurchasing(true);
    setError(null);
    try {
      await rc.purchase({ rcPackage: selectedPkg });
      setSuccess(true);
    } catch (e: unknown) {
      const err = e as { errorCode?: number; message?: string };
      if (err.errorCode !== 1) {
        setError(err.message ?? 'Purchase failed. Please try again.');
      }
    } finally {
      setPurchasing(false);
    }
  }, [selectedPkg, userId]);

  return {
    success,
    userIsLifetime,
    userIsRecurringPro,
    managementUrl,
    expiresAt,
    packages: offerings?.current?.availablePackages ?? [],
    selectedPkg,
    setSelectedPkg,
    loading,
    purchasing,
    error,
    userId,
    handlePurchase,
  };
}
```

- [ ] **Run tests — expect pass**

```bash
npm run test:web -- useWebPaywall
```

Expected: all tests PASS

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/hooks/useWebPaywall.ts tests/unit/web/hooks/useWebPaywall.test.ts
git commit -m "feat: extract useWebPaywall hook with tests"
```

---

## Task 5: Create PaywallPackageCard

**Files:**
- Create: `web/app/(app)/upgrade/components/PaywallPackageCard.tsx`

- [ ] **Create component**

```tsx
// web/app/(app)/upgrade/components/PaywallPackageCard.tsx
'use client';

import type { Package } from '@revenuecat/purchases-js';

interface Props {
  pkg: Package;
  selected: boolean;
  onSelect: (pkg: Package) => void;
}

function getPackageLabel(identifier: string): { label: string; sublabel: string; badge: string | null } {
  if (identifier.includes('lifetime')) return { label: 'Lifetime', sublabel: 'one-time', badge: 'Limited offer' };
  if (identifier.includes('annual')) return { label: 'Annual', sublabel: 'per year', badge: 'Best value' };
  return { label: 'Monthly', sublabel: 'per month', badge: null };
}

export function PaywallPackageCard({ pkg, selected, onSelect }: Props) {
  const { label, sublabel, badge } = getPackageLabel(pkg.identifier);
  const price =
    pkg.webBillingProduct?.currentPrice?.formattedPrice ??
    pkg.rcBillingProduct?.currentPrice?.formattedPrice ??
    '—';

  return (
    <button
      type="button"
      onClick={() => onSelect(pkg)}
      className={`w-full flex items-center justify-between rounded-xl border px-4 py-3.5 transition ${
        selected
          ? 'border-primary bg-primary/10'
          : 'border-border bg-background-secondary hover:border-border-light'
      }`}>
      <div className="flex items-center gap-3">
        <div
          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
            selected ? 'border-primary' : 'border-text-muted'
          }`}>
          {selected && <div className="w-2 h-2 rounded-full bg-primary" />}
        </div>
        <div className="text-left">
          <p className={`text-sm font-semibold ${selected ? 'text-white' : 'text-text-secondary'}`}>
            {label}
          </p>
          <p className="text-xs text-text-muted">{sublabel}</p>
        </div>
      </div>
      <div className="text-right space-y-1">
        {badge && <span className="block text-xs font-semibold text-success">{badge}</span>}
        <span className={`text-sm font-bold ${selected ? 'text-white' : 'text-text-secondary'}`}>
          {price}
        </span>
      </div>
    </button>
  );
}
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/PaywallPackageCard.tsx
git commit -m "refactor: add PaywallPackageCard component"
```

---

## Task 6: Create PaywallSuccessView

**Files:**
- Create: `web/app/(app)/upgrade/components/PaywallSuccessView.tsx`

- [ ] **Create component**

```tsx
// web/app/(app)/upgrade/components/PaywallSuccessView.tsx

import Link from 'next/link';

export function PaywallSuccessView() {
  return (
    <div className="max-w-lg mx-auto py-16 text-center space-y-4">
      <div className="text-5xl">🎉</div>
      <h1 className="text-2xl font-bold text-white">Welcome to Pro!</h1>
      <p className="text-text-secondary">Your subscription is now active.</p>
      <Link
        href="/"
        className="inline-block mt-4 rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90">
        Get started
      </Link>
    </div>
  );
}
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/PaywallSuccessView.tsx
git commit -m "refactor: add PaywallSuccessView component"
```

---

## Task 7: Create PaywallLifetimeView

**Files:**
- Create: `web/app/(app)/upgrade/components/PaywallLifetimeView.tsx`

- [ ] **Create component**

```tsx
// web/app/(app)/upgrade/components/PaywallLifetimeView.tsx

import Link from 'next/link';
import { PRO_FEATURES } from '../constants';

export function PaywallLifetimeView() {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Lifetime
        </span>
        <h1 className="text-2xl font-bold text-white">You&apos;re a lifetime member</h1>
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

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/PaywallLifetimeView.tsx
git commit -m "refactor: add PaywallLifetimeView component"
```

---

## Task 8: Create PaywallManageView

**Files:**
- Create: `web/app/(app)/upgrade/components/PaywallManageView.tsx`

- [ ] **Create component**

```tsx
// web/app/(app)/upgrade/components/PaywallManageView.tsx

import type { ReactNode } from 'react';
import { PRO_FEATURES } from '../constants';

interface Props {
  managementUrl: string | null;
  expiresAt: string | null;
}

function getCancelContent(managementUrl: string | null): ReactNode {
  if (managementUrl) {
    return (
      <a
        href={managementUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-secondary text-center hover:text-white hover:border-border-light transition">
        Manage subscription
      </a>
    );
  }
  return (
    <p className="text-sm text-text-muted">
      To cancel, contact us at{' '}
      <a href="mailto:support@scopedin.app" className="text-primary hover:underline">
        support@scopedin.app
      </a>
    </p>
  );
}

export function PaywallManageView({ managementUrl, expiresAt }: Props) {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">Your subscription</h1>
        {expiresAt && (
          <p className="text-text-secondary text-sm">
            Renews{' '}
            {new Date(expiresAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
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
        {getCancelContent(managementUrl)}
      </div>
    </div>
  );
}
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/PaywallManageView.tsx
git commit -m "refactor: add PaywallManageView component"
```

---

## Task 9: Create PaywallPurchaseView

**Files:**
- Create: `web/app/(app)/upgrade/components/PaywallPurchaseView.tsx`

- [ ] **Create component**

```tsx
// web/app/(app)/upgrade/components/PaywallPurchaseView.tsx
'use client';

import Link from 'next/link';
import type { Package } from '@revenuecat/purchases-js';
import { PRO_FEATURES } from '../constants';
import { PaywallPackageCard } from './PaywallPackageCard';

interface Props {
  packages: Package[];
  selectedPkg: Package | null;
  onSelect: (pkg: Package) => void;
  onPurchase: () => Promise<void>;
  purchasing: boolean;
  loading: boolean;
  error: string | null;
  userId: string | null;
}

function PackageList({
  loading,
  error,
  packages,
  selectedPkg,
  onSelect,
}: Pick<Props, 'loading' | 'error' | 'packages' | 'selectedPkg' | 'onSelect'>) {
  if (loading) return <div className="text-center text-text-muted text-sm py-8">Loading pricing…</div>;
  if (error && packages.length === 0) return <div className="text-center text-danger text-sm py-4">{error}</div>;
  return (
    <div className="space-y-3">
      {packages.map((pkg) => (
        <PaywallPackageCard
          key={pkg.identifier}
          pkg={pkg}
          selected={selectedPkg?.identifier === pkg.identifier}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function SubscribeButton({
  userId,
  purchasing,
  selectedPkg,
  onPurchase,
}: Pick<Props, 'userId' | 'purchasing' | 'selectedPkg' | 'onPurchase'>) {
  const price =
    selectedPkg?.webBillingProduct?.currentPrice?.formattedPrice ??
    selectedPkg?.rcBillingProduct?.currentPrice?.formattedPrice ??
    '';

  if (!userId) {
    return (
      <Link
        href="/login"
        className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
        Sign in to subscribe
      </Link>
    );
  }

  let label = 'Subscribe';
  if (purchasing) label = 'Processing…';
  else if (selectedPkg) label = `Subscribe · ${price}`;

  return (
    <button
      type="button"
      onClick={onPurchase}
      disabled={purchasing || !selectedPkg}
      className="w-full rounded-xl bg-primary py-4 font-bold text-white hover:bg-primary/90 disabled:opacity-50 transition">
      {label}
    </button>
  );
}

export function PaywallPurchaseView({
  packages,
  selectedPkg,
  onSelect,
  onPurchase,
  purchasing,
  loading,
  error,
  userId,
}: Props) {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">Unlock ScopedIn Pro</h1>
        <p className="text-text-secondary text-sm">
          Deeper insights, powerful tools, and total control over your productivity.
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

      <PackageList
        loading={loading}
        error={error}
        packages={packages}
        selectedPkg={selectedPkg}
        onSelect={onSelect}
      />

      {error && packages.length > 0 && (
        <p className="text-danger text-sm text-center">{error}</p>
      )}

      <SubscribeButton
        userId={userId}
        purchasing={purchasing}
        selectedPkg={selectedPkg}
        onPurchase={onPurchase}
      />

      <p className="text-xs text-text-muted text-center leading-relaxed">
        Subscriptions renew automatically. Cancel anytime in your account settings. By subscribing
        you agree to our Terms of Service and Privacy Policy.
      </p>
    </div>
  );
}
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/PaywallPurchaseView.tsx
git commit -m "refactor: add PaywallPurchaseView component"
```

---

## Task 10: Create new WebPaywall orchestrator

**Files:**
- Create: `web/app/(app)/upgrade/components/WebPaywall.tsx`

- [ ] **Create orchestrator**

```tsx
// web/app/(app)/upgrade/components/WebPaywall.tsx
'use client';

import { useWebPaywall } from '../hooks/useWebPaywall';
import { PaywallSuccessView } from './PaywallSuccessView';
import { PaywallLifetimeView } from './PaywallLifetimeView';
import { PaywallManageView } from './PaywallManageView';
import { PaywallPurchaseView } from './PaywallPurchaseView';

export function WebPaywall() {
  const {
    success,
    userIsLifetime,
    userIsRecurringPro,
    managementUrl,
    expiresAt,
    packages,
    selectedPkg,
    setSelectedPkg,
    loading,
    purchasing,
    error,
    userId,
    handlePurchase,
  } = useWebPaywall();

  if (success) return <PaywallSuccessView />;
  if (userIsLifetime) return <PaywallLifetimeView />;
  if (userIsRecurringPro) return <PaywallManageView managementUrl={managementUrl} expiresAt={expiresAt} />;

  return (
    <PaywallPurchaseView
      packages={packages}
      selectedPkg={selectedPkg}
      onSelect={setSelectedPkg}
      onPurchase={handlePurchase}
      purchasing={purchasing}
      loading={loading}
      error={error}
      userId={userId}
    />
  );
}
```

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/components/WebPaywall.tsx
git commit -m "refactor: add WebPaywall orchestrator"
```

---

## Task 11: Update page.tsx, delete old WebPaywall

**Files:**
- Modify: `web/app/(app)/upgrade/page.tsx`
- Delete: `web/components/WebPaywall.tsx`

- [ ] **Update page.tsx import**

Change the import in `web/app/(app)/upgrade/page.tsx`:

```tsx
import { WebPaywall } from './components/WebPaywall';

export const metadata = { title: 'Upgrade to Pro — ScopedIn' };

export default function UpgradePage() {
  return <WebPaywall />;
}
```

- [ ] **Delete old file**

```bash
rm web/components/WebPaywall.tsx
```

- [ ] **Verify no other files import from the old path**

```bash
grep -r "from '@/components/WebPaywall'" web/
grep -r "from '../components/WebPaywall'" web/
```

Expected: no output

- [ ] **Commit**

```bash
git add web/app/\(app\)/upgrade/page.tsx
git rm web/components/WebPaywall.tsx
git commit -m "refactor: update page.tsx import, delete old WebPaywall"
```

---

## Task 12: Verify + PR

- [ ] **Run typecheck**

```bash
npm run web:typecheck
```

Expected: no errors in files you touched

- [ ] **Run full test suite**

```bash
npm test
```

Expected: all tests pass

- [ ] **Run code-reviewer agent**

Use `superpowers:requesting-code-review` skill. Pass the diff of all changed files.

- [ ] **Fix any critical/important issues found**

- [ ] **Create PR**

```bash
gh pr create --title "refactor: split WebPaywall into hook + colocated view components" --body "$(cat <<'EOF'
## Summary
- Extracts all state/data fetching into `useWebPaywall` hook
- Splits 4 view states into focused presentational components
- Moves everything to `web/app/(app)/upgrade/` (colocation rule)
- Extracts `PRO_FEATURES` to `constants.ts`
- Pure refactor — no behavior changes

## Test plan
- [ ] `useWebPaywall` unit tests pass (`npm run test:web -- useWebPaywall`)
- [ ] Full test suite passes (`npm test`)
- [ ] `/upgrade` page loads and shows purchase flow
- [ ] Purchase flow completes and shows success screen
- [ ] Pro subscriber sees manage subscription view
- [ ] Lifetime member sees lifetime view

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```
