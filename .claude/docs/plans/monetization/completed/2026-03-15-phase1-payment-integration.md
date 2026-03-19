# Phase 1: Payment Integration — RevenueCat + Stripe

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire up in-app subscriptions (mobile via RevenueCat IAP, web via Stripe through RevenueCat) so users can upgrade from free to pro. Subscription state syncs to `user_profiles.tier` via webhooks.

**Architecture:** RevenueCat wraps Apple IAP and Google Play Billing into a unified SDK. The same SDK handles web purchases via Stripe (RevenueCat Web Billing). A Supabase Edge Function receives RevenueCat webhooks and updates `user_profiles.tier`. The mobile app and web app both check entitlements via the RevenueCat SDK for instant UI, and fall back to the DB `tier` column for server-side checks.

**Tech Stack:** `react-native-purchases` + `react-native-purchases-ui` (mobile), RevenueCat Web SDK (web), Supabase Edge Function (webhook handler), RevenueCat dashboard (product config).

**Pricing:** $4.99/mo or $39.99/yr. Optional $99.99 lifetime (limited launch offer).

**Implementation status (2026-03-19):** Core paths are **implemented** in-repo: mobile `react-native-purchases` + `mobile/lib/revenuecat.ts` (platform-specific public SDK keys), web `@revenuecat/purchases-js` + `web/lib/revenuecat.ts`, `supabase/functions/revenuecat-webhook`, paywall UIs (mobile `PaywallScreen`, web upgrade route + hooks). **Still manual:** RevenueCat / Play Console / App Store Connect / Stripe dashboard configuration, webhook secret + env in each environment, Apple Developer account when enabling iOS IAP.

**Prerequisites:**
- Apple Developer account ($99/yr) — needed for iOS IAP; can start with Android-only
- Google Play Console — already set up for closed testing
- RevenueCat account (free tier: $2,500/mo MTR)

---

## Task 1: RevenueCat Account + Product Setup (Manual)

This is dashboard configuration, not code.

**Step 1: Create RevenueCat account**

Sign up at [app.revenuecat.com](https://app.revenuecat.com). Create a new project called "ScopedIn".

**Step 2: Configure platforms**

- **Google Play:** Add Android app with package `com.cwharris77.ScopedIn`. Upload the Google Play service account JSON (from Play Console → Setup → API access).
- **Apple App Store:** Add iOS app with bundle ID `com.cwharris77.ScopedIn`. Upload the App Store Connect shared secret (when Apple developer account is ready). Skip until then.
- **Stripe (Web):** Connect Stripe account for RevenueCat Web Billing.

**Step 3: Create products in stores**

In Google Play Console → Monetize → Subscriptions:
- `scopedin_pro_monthly` — $4.99/mo
- `scopedin_pro_annual` — $39.99/yr
- `scopedin_pro_lifetime` — $99.99 one-time (in-app product, not subscription)

In RevenueCat dashboard → Products:
- Map store products to RevenueCat product identifiers

**Step 4: Create entitlement + offering**

In RevenueCat dashboard:
- Create entitlement: `pro`
- Create offering: `default` with packages: Monthly ($4.99), Annual ($39.99), Lifetime ($99.99)

---

## Task 2: Install RevenueCat SDK (Mobile)

**Skills:** @vercel-react-native-skills

**Files:**
- Modify: `mobile/package.json` (via install)
- Modify: `mobile/app.config.js`

**Step 1: Install packages**

```bash
cd mobile && npx expo install react-native-purchases react-native-purchases-ui
```

**Step 2: Add Expo config plugin**

In `mobile/app.config.js`, add to the `plugins` array:

```js
['react-native-purchases', { apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY }],
```

**Step 3: Add env var**

In `mobile/.env`:

```
EXPO_PUBLIC_REVENUECAT_API_KEY=your_revenuecat_google_api_key
```

Add to EAS secrets:

```bash
eas env:create --scope project --environment production --name EXPO_PUBLIC_REVENUECAT_API_KEY --value "your_key"
```

**Step 4: Commit**

```bash
git add mobile/package.json mobile/app.config.js
git commit -m "feat(mobile): install RevenueCat SDK"
```

---

## Task 3: Initialize RevenueCat + Identify User (Mobile)

**Files:**
- Create: `mobile/lib/revenuecat.ts`
- Modify: `mobile/app/_layout.tsx`

**Step 1: Create RevenueCat initialization module**

Create `mobile/lib/revenuecat.ts`:

```ts
import Purchases from 'react-native-purchases';
import { Platform } from 'react-native';

const API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_API_KEY;

export async function initRevenueCat() {
  if (!API_KEY || Platform.OS === 'web') return;
  Purchases.configure({ apiKey: API_KEY });
}

export async function identifyUser(userId: string) {
  if (Platform.OS === 'web') return;
  await Purchases.logIn(userId);
}

export async function logoutRevenueCat() {
  if (Platform.OS === 'web') return;
  await Purchases.logOut();
}

export async function checkProEntitlement(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const info = await Purchases.getCustomerInfo();
  return info.entitlements.active['pro'] !== undefined;
}
```

**Step 2: Initialize in root layout**

In `mobile/app/_layout.tsx`, import and call `initRevenueCat()` in the top-level setup (before `RootLayout`), similar to how Sentry is initialized:

```ts
import { initRevenueCat } from '@/lib/revenuecat';
initRevenueCat();
```

**Step 3: Identify user on auth**

In `mobile/contexts/AuthContext.tsx`, after session is set:
- On sign-in: call `identifyUser(session.user.id)`
- On sign-out: call `logoutRevenueCat()`

**Step 4: Commit**

```bash
git add mobile/lib/revenuecat.ts mobile/app/_layout.tsx mobile/contexts/AuthContext.tsx
git commit -m "feat(mobile): initialize RevenueCat and identify users"
```

---

## Task 4: RevenueCat Webhook → Supabase Edge Function

**Skills:** @create-migration

**Files:**
- Create: `supabase/functions/revenuecat-webhook/index.ts`
- Create: `supabase/migrations/YYYYMMDD_add_subscription_metadata.sql`

**Step 1: Add subscription metadata columns**

Create a migration to store subscription details alongside the tier:

```sql
ALTER TABLE public.user_profiles
  ADD COLUMN subscription_provider text,
  ADD COLUMN subscription_expires_at timestamptz,
  ADD COLUMN revenuecat_app_user_id text;

COMMENT ON COLUMN public.user_profiles.subscription_provider IS 'stripe, play_store, app_store, or null (manual/free)';
```

**Step 2: Create the Edge Function**

Create `supabase/functions/revenuecat-webhook/index.ts`:

```ts
import { createClient } from 'jsr:@supabase/supabase-js@2';

const REVENUECAT_WEBHOOK_AUTH_KEY = Deno.env.get('REVENUECAT_WEBHOOK_AUTH_KEY');

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

const GRANT_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'PRODUCT_CHANGE',
]);

const REVOKE_EVENTS = new Set([
  'EXPIRATION',
  'BILLING_ISSUE',
]);

Deno.serve(async (req) => {
  // Verify webhook auth
  const authHeader = req.headers.get('Authorization');
  if (REVENUECAT_WEBHOOK_AUTH_KEY && authHeader !== `Bearer ${REVENUECAT_WEBHOOK_AUTH_KEY}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const body = await req.json();
  const event = body.event;
  const type = event?.type;
  const userId = event?.app_user_id;

  if (!type || !userId) {
    return new Response('Missing event type or user ID', { status: 400 });
  }

  let updates: Record<string, unknown> = {};

  if (GRANT_EVENTS.has(type)) {
    updates = {
      tier: 'pro',
      subscription_provider: event.store,
      subscription_expires_at: event.expiration_at_ms
        ? new Date(event.expiration_at_ms).toISOString()
        : null,
      revenuecat_app_user_id: userId,
    };
  } else if (REVOKE_EVENTS.has(type)) {
    updates = {
      tier: 'free',
      subscription_provider: null,
      subscription_expires_at: null,
    };
  } else {
    return new Response('Event type ignored', { status: 200 });
  }

  const { error } = await supabase
    .from('user_profiles')
    .update(updates)
    .eq('id', userId);

  if (error) {
    console.error('Failed to update user profile:', error);
    return new Response('DB update failed', { status: 500 });
  }

  // Also reset AI credits when upgrading to pro
  if (updates.tier === 'pro') {
    await supabase.rpc('refresh_ai_credits_if_expired', {
      p_user_id: userId,
      p_tier: 'pro',
    });
  }

  return new Response('ok', { status: 200 });
});
```

**Step 3: Set secrets**

```bash
eas env:create --scope project --environment production --name REVENUECAT_WEBHOOK_AUTH_KEY --value "your_key"
```

Also set in Supabase dashboard (or via CLI) for the Edge Function environment.

**Step 4: Configure webhook in RevenueCat**

In RevenueCat dashboard → Project Settings → Integrations → Webhooks:
- URL: `https://YOUR_SUPABASE_PROJECT.supabase.co/functions/v1/revenuecat-webhook`
- Auth header: `Bearer YOUR_WEBHOOK_AUTH_KEY`

**Step 5: Commit**

```bash
git add supabase/functions/revenuecat-webhook/ supabase/migrations/
git commit -m "feat: add RevenueCat webhook Edge Function and subscription metadata"
```

---

## Task 5: Paywall Screen (Mobile)

**Skills:** @scopedin-brand-guidelines, @vercel-react-native-skills

**Files:**
- Create: `mobile/app/(screens)/upgrade.tsx`
- Create: `mobile/components/PaywallScreen.tsx`

**Step 1: Create the paywall screen**

Build a paywall screen that:
- Shows the three plan options (monthly, annual, lifetime)
- Uses `RevenueCatUI.presentPaywallIfNeeded` for the purchase flow (or a custom UI)
- Displays current plan status
- Handles restore purchases
- Follows ScopedIn brand guidelines (dark theme, `#087f8c` primary)

**Step 2: Add navigation to paywall**

Add an "Upgrade to Pro" button/banner in:
- Settings screen (`mobile/app/(tabs)/settings.tsx`)
- Analytics screen when credits are low
- AI insights card when out of credits

**Step 3: Commit**

```bash
git add mobile/app/(screens)/upgrade.tsx mobile/components/PaywallScreen.tsx
git commit -m "feat(mobile): add paywall screen with RevenueCat UI"
```

---

## Task 6: Gate Existing Pro Features

**Files:**
- Modify: `mobile/app/(tabs)/settings.tsx` (goals limit)
- Create: `shared/utils/tierGating.ts` (centralized gating logic)

**Step 1: Create tier gating utility**

Create `shared/utils/tierGating.ts`:

```ts
export const TIER_LIMITS = {
  free: {
    maxActiveGoals: 1,
    aiCreditsPerWeek: 7,
    canExport: false,
    advancedRecurrence: false,
  },
  pro: {
    maxActiveGoals: Infinity,
    aiCreditsPerWeek: 30,
    canExport: true,
    advancedRecurrence: true,
  },
} as const;

export type Tier = keyof typeof TIER_LIMITS;

export function getTierLimits(tier: string) {
  return TIER_LIMITS[tier as Tier] ?? TIER_LIMITS.free;
}
```

**Step 2: Gate goals to 1 for free users**

In the settings goal-add handler, check `getTierLimits(tier).maxActiveGoals` before allowing creation. Show upgrade prompt if limit reached.

**Step 3: Commit**

```bash
git add shared/utils/tierGating.ts mobile/app/(tabs)/settings.tsx
git commit -m "feat: add tier gating utility and gate goals for free users"
```

---

## Task 7: RevenueCat Web SDK (Next.js)

**Files:**
- Modify: `web/package.json` (via install)
- Create: `web/lib/revenuecat.ts`
- Modify: `web/contexts/AuthContext.tsx`

**Step 1: Install**

```bash
cd web && npm install @revenuecat/purchases-js
```

**Step 2: Create web RevenueCat client**

Create `web/lib/revenuecat.ts` with initialization and purchase flow for web (Stripe-powered checkout via RevenueCat Web Billing SDK).

**Step 3: Add upgrade flow to web settings/pricing page**

Build or modify a pricing/upgrade page at `/settings` or `/upgrade` that shows plans and triggers RevenueCat web checkout.

**Step 4: Commit**

```bash
git add web/lib/revenuecat.ts web/package.json web/contexts/AuthContext.tsx
git commit -m "feat(web): add RevenueCat Web SDK for Stripe-powered subscriptions"
```

---

## Manual Steps Summary

| Platform | Action | Where |
|----------|--------|-------|
| RevenueCat | Create account, configure project, products, entitlement, offering | app.revenuecat.com |
| Google Play | Create subscription products | Play Console → Monetize |
| Google Play | Upload service account JSON to RevenueCat | RevenueCat dashboard |
| Stripe | Connect to RevenueCat for web billing | RevenueCat → Integrations |
| Supabase | Set `REVENUECAT_WEBHOOK_AUTH_KEY` secret | Supabase dashboard |
| EAS | Set `EXPO_PUBLIC_REVENUECAT_API_KEY` | `eas env:create` |
| RevenueCat | Configure webhook URL | RevenueCat → Webhooks |
| App Store Connect | Create subscription products (when Apple dev account ready) | App Store Connect |
