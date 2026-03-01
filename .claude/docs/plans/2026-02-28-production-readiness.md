# Production Readiness Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Get the app production-ready for Android closed testing: in-app privacy policy link, CI/CD pipeline, and error/log observability via Sentry + BetterStack.

**Architecture:** Privacy policy is already live at `https://scopedin.app/privacy` — we just need a `Linking.openURL` link in the auth screens. Sentry config files exist but the client config is not imported. BetterStack browser package is installed but not wired. CI/CD workflow exists but is disabled. We'll create an EAS build workflow for automated Android builds.

**Tech Stack:** Expo Router, React Native Linking, @sentry/nextjs, @logtail/browser, GitHub Actions, EAS Workflows

---

## Task 1: Privacy Policy Link on Sign-In Screen

**Files:**
- Modify: `mobile/app/(auth)/index.tsx`

**Step 1: Add Linking import and privacy link**

In `mobile/app/(auth)/index.tsx`, add `Linking` to the RN import and add a privacy policy TouchableOpacity below the sign-up link:

```tsx
// Add Linking to the existing import on line 6
import { Alert, Linking, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
```

Add below the `<Link href="/sign-up">` block (after line 90, before the closing `</View>`):

```tsx
      <TouchableOpacity
        style={styles.privacyLink}
        onPress={() => Linking.openURL('https://scopedin.app/privacy')}
        accessibilityRole="link"
        accessibilityLabel="Privacy Policy">
        <Text style={styles.privacyLinkText}>Privacy Policy</Text>
      </TouchableOpacity>
```

Add to `StyleSheet.create`:

```tsx
  privacyLink: {
    marginTop: 16,
    alignItems: 'center',
  },
  privacyLinkText: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
```

**Step 2: Commit**

```bash
git add mobile/app/(auth)/index.tsx
git commit -m "feat(mobile): add privacy policy link to sign-in screen"
```

---

## Task 2: Privacy Policy Link on Sign-Up Screen

**Files:**
- Modify: `mobile/app/(auth)/sign-up.tsx`

**Step 1: Add Linking import and privacy link**

In `mobile/app/(auth)/sign-up.tsx`, add `Linking` to the RN import on line 7:

```tsx
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
```

Add below the `<Link href="/(auth)">` block (after line 89, before the closing `</View>`):

```tsx
      <TouchableOpacity
        style={styles.privacyLink}
        onPress={() => Linking.openURL('https://scopedin.app/privacy')}
        accessibilityRole="link"
        accessibilityLabel="Privacy Policy">
        <Text style={styles.privacyLinkText}>Privacy Policy</Text>
      </TouchableOpacity>
```

Add to `StyleSheet.create`:

```tsx
  privacyLink: {
    marginTop: 16,
    alignItems: 'center',
  },
  privacyLinkText: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
```

**Step 2: Commit**

```bash
git add mobile/app/(auth)/sign-up.tsx
git commit -m "feat(mobile): add privacy policy link to sign-up screen"
```

---

## Task 3: Enable GitHub Actions CI

**Files:**
- Modify: `.github/workflows/ci.yml:5-6` and `:8-9`

**Step 1: Re-enable the workflow**

Change `branches: ["none"]` on both the `push` and `pull_request` triggers to `["main"]`:

```yaml
on:
  push:
    branches: ["main"]
  pull_request:
    branches: ["main"]
```

**Step 2: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: enable GitHub Actions CI on main branch"
```

**Step 3: Set GitHub Secrets (manual step)**

Go to GitHub repo → Settings → Secrets → Actions → New repository secret. Add:
- `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your Supabase anon key

These are already referenced in `.github/workflows/ci.yml` for the E2E job.

---

## Task 4: Create EAS Android Build Workflow

**Files:**
- Create: `.eas/workflows/build-android.yml`

**Step 1: Create the workflows directory and file**

```bash
mkdir -p .eas/workflows
```

Create `.eas/workflows/build-android.yml`:

```yaml
name: Build Android (Production)

on:
  push:
    branches:
      - main

jobs:
  build:
    name: Build Android AAB
    type: build
    params:
      platform: android
      profile: production
```

**Step 2: Commit**

```bash
git add .eas/workflows/build-android.yml
git commit -m "ci: add EAS Android production build workflow"
```

**Step 3: Connect EAS GitHub App (manual)**

In the [Expo dashboard](https://expo.dev), go to your project → Workflows → Connect GitHub. This links your repo so EAS workflows trigger on push.

---

## Task 5: Wire Sentry Client Config (Web)

The three Sentry config files exist and call `Sentry.init()` using `NEXT_PUBLIC_SENTRY_DSN`. The client config is not yet imported in `instrumentation-client.ts`, and `next.config.ts` is not wrapped with `withSentryConfig`.

**Files:**
- Modify: `web/instrumentation-client.ts`
- Modify: `web/next.config.ts`

**Step 1: Import Sentry client config in instrumentation-client.ts**

Add to the top of `web/instrumentation-client.ts` (before the posthog import):

```ts
import './sentry.client.config';
```

Final file:

```ts
import './sentry.client.config';
import posthog from 'posthog-js';

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  api_host: '/ingest',
  ui_host: 'https://us.posthog.com',
  defaults: '2026-01-30',
  capture_exceptions: true,
  debug: process.env.NODE_ENV === 'development',
});
```

**Step 2: Wrap next.config.ts with withSentryConfig**

Replace `web/next.config.ts` with:

```ts
import { withSentryConfig } from '@sentry/nextjs';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-tooltip'],
  },
  async rewrites() {
    return [
      {
        source: '/ingest/static/:path*',
        destination: 'https://us-assets.i.posthog.com/static/:path*',
      },
      {
        source: '/ingest/:path*',
        destination: 'https://us.i.posthog.com/:path*',
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  // Get these from sentry.io → Settings → Projects → your project → Client Keys
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  disableLogger: true,
});
```

**Step 3: Add env vars to Vercel (manual)**

In Vercel dashboard → your project → Settings → Environment Variables, add:
- `NEXT_PUBLIC_SENTRY_DSN` — from Sentry → Project → Client Keys
- `SENTRY_ORG` — your Sentry org slug
- `SENTRY_PROJECT` — your Sentry project slug
- `SENTRY_AUTH_TOKEN` — from Sentry → Settings → Auth Tokens (needed for source maps)

Also add `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` to GitHub Secrets for CI source map uploads.

**Step 4: Commit**

```bash
git add web/instrumentation-client.ts web/next.config.ts
git commit -m "feat(web): wire Sentry client config and withSentryConfig wrapper"
```

---

## Task 6: Wire BetterStack Logger (Web)

`@logtail/browser` is already in `web/package.json`. BetterStack is for structured log shipping — different from Sentry's error tracking. We'll create a thin logger and init it in `instrumentation-client.ts`.

**Files:**
- Create: `web/lib/logger.ts`
- Modify: `web/instrumentation-client.ts`

**Step 1: Create logger utility**

Create `web/lib/logger.ts`:

```ts
import { Logtail } from '@logtail/browser';

// Initialized lazily so it's safe to import server-side (where window is undefined)
let _logger: Logtail | null = null;

export function getLogger(): Logtail | null {
  if (typeof window === 'undefined') return null;
  if (!_logger && process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN) {
    _logger = new Logtail(process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN);
  }
  return _logger;
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => getLogger()?.info(message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => getLogger()?.warn(message, meta),
  error: (message: string, meta?: Record<string, unknown>) => getLogger()?.error(message, meta),
};
```

**Step 2: Initialize in instrumentation-client.ts**

Add BetterStack init after the sentry import (it's lazy via `getLogger()`, so no extra init call needed — importing the module is sufficient). Just add a doc comment:

```ts
import './sentry.client.config';
import './lib/logger'; // initializes BetterStack logger
import posthog from 'posthog-js';

posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  api_host: '/ingest',
  ui_host: 'https://us.posthog.com',
  defaults: '2026-01-30',
  capture_exceptions: true,
  debug: process.env.NODE_ENV === 'development',
});
```

**Step 3: Add env var to Vercel (manual)**

In Vercel → Settings → Environment Variables:
- `NEXT_PUBLIC_BETTERSTACK_TOKEN` — from BetterStack → Sources → your source → Source token

**Step 4: Commit**

```bash
git add web/lib/logger.ts web/instrumentation-client.ts
git commit -m "feat(web): add BetterStack structured logger"
```

---

## Task 7: Mobile Sentry Setup

> ⚠️ This task requires a new Android build to take effect. Do this after the current closed testing review is complete, then submit a new build.

**Files:**
- Modify: `mobile/package.json` (via install command)
- Modify: `mobile/app.json`
- Modify: `mobile/app/_layout.tsx`

**Step 1: Install Sentry**

Run from the repo root:

```bash
cd mobile && npx expo install @sentry/react-native
```

**Step 2: Add Expo plugin to app.json**

In `mobile/app.json`, add to the `plugins` array:

```json
["@sentry/react-native/expo", {
  "organization": "YOUR_SENTRY_ORG",
  "project": "YOUR_SENTRY_PROJECT"
}]
```

**Step 3: Initialize Sentry in _layout.tsx**

Read `mobile/app/_layout.tsx` first. Then add at the top of the file, before any other imports:

```ts
import * as Sentry from '@sentry/react-native';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
  debug: __DEV__,
});
```

Wrap the root component export with `Sentry.wrap`:

```ts
export default Sentry.wrap(RootLayout);
```

**Step 4: Add env var to mobile/.env**

```
EXPO_PUBLIC_SENTRY_DSN=your-sentry-dsn-here
```

Get the DSN from Sentry → Project → Client Keys.

**Step 5: Add to EAS Secrets (manual)**

```bash
eas secret:create --scope project --name EXPO_PUBLIC_SENTRY_DSN --value "your-dsn"
```

**Step 6: Rebuild**

```bash
cd mobile && eas build --platform android --profile production
```

**Step 7: Commit**

```bash
git add mobile/app.json mobile/app/_layout.tsx mobile/package.json
git commit -m "feat(mobile): add Sentry error tracking"
```

---

## Task 8: Mobile BetterStack Logger

> Can be done without a rebuild (pure JS). No native code required.

**Files:**
- Modify: `mobile/package.json` (via install)
- Create: `mobile/lib/logger.ts`

**Step 1: Install**

```bash
cd mobile && npm install @logtail/js
```

**Step 2: Create logger**

Create `mobile/lib/logger.ts`:

```ts
import { Logtail } from '@logtail/js';

const token = process.env.EXPO_PUBLIC_BETTERSTACK_TOKEN;

const _logger = token ? new Logtail(token) : null;

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => _logger?.info(message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => _logger?.warn(message, meta),
  error: (message: string, meta?: Record<string, unknown>) => _logger?.error(message, meta),
};
```

**Step 3: Add env var to mobile/.env**

```
EXPO_PUBLIC_BETTERSTACK_TOKEN=your-betterstack-source-token
```

**Step 4: Add to EAS Secrets (manual)**

```bash
eas secret:create --scope project --name EXPO_PUBLIC_BETTERSTACK_TOKEN --value "your-token"
```

**Step 5: Commit**

```bash
git add mobile/lib/logger.ts mobile/package.json
git commit -m "feat(mobile): add BetterStack structured logger"
```

---

## Manual Steps Summary

These can't be automated — do them alongside the code tasks:

| Platform | Action | Where |
|----------|--------|-------|
| Vercel | Add `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Vercel → Settings → Env Vars |
| Vercel | Add `NEXT_PUBLIC_BETTERSTACK_TOKEN` | Vercel → Settings → Env Vars |
| GitHub | Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SENTRY_AUTH_TOKEN` | GitHub → Settings → Secrets |
| EAS | Add `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_BETTERSTACK_TOKEN` | `eas secret:create` |
| Expo Dashboard | Connect GitHub repo to EAS Workflows | expo.dev → project → Workflows |
