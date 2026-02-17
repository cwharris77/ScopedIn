# Audit Recommendations Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement all 5 audit recommendations — auth security, CI/CD, error tracking (BetterStack), E2E testing (Playwright), and analytics (PostHog) — to harden ScopedIn for production.

**Architecture:** Each recommendation is an independent workstream that modifies specific files. Auth security and CI/CD are pure config changes. Error tracking, E2E, and analytics add new dependencies and provider wrappers. All changes are additive — no existing behavior changes.

**Tech Stack:** Supabase Edge Functions (Deno), Next.js 16, Expo SDK 54, BetterStack/Logtail, Playwright, PostHog.

---

## Task 1: Auth Security — Re-enable verify_jwt

**Files:**
- Modify: `supabase/config.toml:52-56`

**Step 1: Update config.toml**

Change both edge function configs from `verify_jwt = false` to `verify_jwt = true`:

```toml
[functions.analyze-tasks]
verify_jwt = true

[functions.delete-account]
verify_jwt = true
```

**Step 2: Verify edge functions still work locally**

Run: `npm run functions:serve`

Note: The local serve command uses `--no-verify-jwt` flag so local dev is unaffected. In production, Supabase gateway will now reject requests without a valid JWT before they reach the function code. The existing manual `getUser()` calls remain as defense-in-depth.

**Step 3: Commit**

```bash
git add supabase/config.toml
git commit -m "security: re-enable verify_jwt on edge functions"
```

---

## Task 2: Security Headers — Next.js

**Files:**
- Modify: `web/next.config.ts`
- Create: `web/middleware.ts`

**Step 1: Add security headers in next.config.ts**

Replace the contents of `web/next.config.ts`:

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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

export default nextConfig;
```

**Step 2: Create web/middleware.ts**

The project has a Supabase middleware utility at `web/lib/supabase/middleware.ts` but no root `web/middleware.ts` entry point. Create it:

```typescript
import { updateSession } from '@/lib/supabase/middleware';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
```

**Step 3: Verify locally**

Run: `npm run web:dev`

Check response headers with: `curl -I http://localhost:3000`

Verify `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, etc. are present.

**Step 4: Commit**

```bash
git add web/next.config.ts web/middleware.ts
git commit -m "security: add security headers and Next.js middleware"
```

---

## Task 3: CI/CD — GitHub Actions

**Files:**
- Create: `.github/workflows/ci.yml`

**Step 1: Create the CI workflow**

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint-and-test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Lint web
        run: npm run web:lint

      - name: Lint mobile
        run: npm run mobile:lint

      - name: Typecheck mobile
        run: npm run mobile:typecheck

      - name: Run tests
        run: npm run test:all

      - name: Build web
        run: npm run web:build
```

**Step 2: Commit**

```bash
mkdir -p .github/workflows
git add .github/workflows/ci.yml
git commit -m "ci: add GitHub Actions workflow for lint, test, and build"
```

---

## Task 4: Error Tracking — BetterStack (Logtail)

**Files:**
- Create: `web/lib/logtail.ts`
- Create: `web/app/global-error.tsx`
- Modify: `web/app/layout.tsx`
- Modify: `web/package.json` (via npm install)

### Step 1: Install Logtail for web

Run: `npm install @logtail/browser -w web`

### Step 2: Create web/lib/logtail.ts

```typescript
import { Logtail } from '@logtail/browser';

const token = process.env.NEXT_PUBLIC_BETTERSTACK_SOURCE_TOKEN;

export const logtail = token ? new Logtail(token) : null;
```

### Step 3: Create web/app/global-error.tsx

This is Next.js's root error boundary for unhandled errors:

```tsx
'use client';

import { logtail } from '@/lib/logtail';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logtail?.error('Unhandled error', {
      message: error.message,
      digest: error.digest,
      stack: error.stack,
    });
  }, [error]);

  return (
    <html>
      <body className="flex min-h-screen items-center justify-center bg-[#181922] text-white">
        <div className="text-center">
          <h2 className="mb-4 text-xl font-semibold">Something went wrong</h2>
          <button
            onClick={reset}
            className="rounded bg-[#087f8c] px-4 py-2 text-white hover:opacity-90"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
```

### Step 4: Add unhandled rejection listener in web layout

Modify `web/app/layout.tsx` — add a client component for global error catching. We'll keep the layout as a server component and add a small client component:

Create `web/components/ErrorLogger.tsx`:

```tsx
'use client';

import { logtail } from '@/lib/logtail';
import { useEffect } from 'react';

export function ErrorLogger() {
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      logtail?.error('Uncaught error', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      logtail?.error('Unhandled promise rejection', {
        reason: String(event.reason),
      });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  return null;
}
```

Then in `web/app/layout.tsx`, add `<ErrorLogger />` inside the body:

```tsx
import { ErrorLogger } from '@/components/ErrorLogger';
// ... existing imports ...

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ErrorLogger />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
```

### Step 5: Commit

```bash
git add web/lib/logtail.ts web/app/global-error.tsx web/components/ErrorLogger.tsx web/app/layout.tsx web/package.json
git commit -m "feat: add BetterStack error tracking for web"
```

---

## Task 5: E2E Testing — Playwright

**Files:**
- Create: `web/playwright.config.ts`
- Create: `tests/e2e/happy-path.spec.ts`
- Modify: `web/package.json` (via npm install)
- Modify: `.github/workflows/ci.yml`

### Step 1: Install Playwright in web workspace

Run: `npm install -D @playwright/test -w web`

### Step 2: Create web/playwright.config.ts

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '../tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    cwd: '../web',
  },
});
```

### Step 3: Create tests/e2e/happy-path.spec.ts

```typescript
import { expect, test } from '@playwright/test';

test.describe('Core happy path', () => {
  test('loads the about/landing page when not authenticated', async ({ page }) => {
    await page.goto('/');
    // Unauthenticated users are redirected to /about
    await expect(page).toHaveURL(/about/);
  });

  test('login page is accessible', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/login/);
  });

  test('signup page is accessible', async ({ page }) => {
    await page.goto('/signup');
    await expect(page).toHaveURL(/signup/);
  });
});
```

Note: Full authenticated flows (create task, mark complete, view dashboard) require test user credentials and a running Supabase instance. This initial suite validates routing and accessibility. Authenticated E2E tests can be added later with Supabase test helpers.

### Step 4: Add test:e2e script to root package.json

Add to root `package.json` scripts:

```json
"test:e2e": "npx playwright test --config web/playwright.config.ts"
```

### Step 5: Add Playwright to CI

Add a new job to `.github/workflows/ci.yml` after the existing job:

```yaml
  e2e:
    runs-on: ubuntu-latest
    needs: lint-and-test

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Install Playwright browsers
        run: npx playwright install --with-deps chromium

      - name: Run E2E tests
        run: npm run test:e2e
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY }}
```

### Step 6: Commit

```bash
git add web/playwright.config.ts tests/e2e/happy-path.spec.ts web/package.json package.json .github/workflows/ci.yml
git commit -m "test: add Playwright E2E testing with CI integration"
```

---

## Task 6: Analytics — PostHog (Web)

**Files:**
- Create: `web/lib/posthog.tsx`
- Modify: `web/app/layout.tsx`
- Modify: `web/package.json` (via npm install)

### Step 1: Install PostHog for web

Run: `npm install posthog-js -w web`

### Step 2: Create web/lib/posthog.tsx

```tsx
'use client';

import posthog from 'posthog-js';
import { PostHogProvider as PHProvider, usePostHog } from 'posthog-js/react';
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

if (typeof window !== 'undefined' && POSTHOG_KEY) {
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    person_profiles: 'identified_only',
    capture_pageview: false, // We capture manually below
    capture_pageleave: true,
  });
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ph = usePostHog();

  useEffect(() => {
    if (pathname && ph) {
      let url = window.origin + pathname;
      if (searchParams.toString()) {
        url = url + '?' + searchParams.toString();
      }
      ph.capture('$pageview', { $current_url: url });
    }
  }, [pathname, searchParams, ph]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  if (!POSTHOG_KEY) {
    return <>{children}</>;
  }

  return (
    <PHProvider client={posthog}>
      <PostHogPageView />
      {children}
    </PHProvider>
  );
}
```

### Step 3: Wrap layout with PostHogProvider

Update `web/app/layout.tsx`:

```tsx
import { AuthProvider } from '@/contexts/AuthContext';
import { ErrorLogger } from '@/components/ErrorLogger';
import { PostHogProvider } from '@/lib/posthog';
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Suspense } from 'react';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'ScopedIn',
  description: 'ScopedIn - Productivity Scoping',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ErrorLogger />
        <Suspense fallback={null}>
          <PostHogProvider>
            <AuthProvider>{children}</AuthProvider>
          </PostHogProvider>
        </Suspense>
      </body>
    </html>
  );
}
```

The `<Suspense>` wrapper is needed because `PostHogPageView` uses `useSearchParams()` which requires a Suspense boundary.

### Step 4: Commit

```bash
git add web/lib/posthog.tsx web/app/layout.tsx web/package.json
git commit -m "feat: add PostHog analytics for web"
```

---

## Task 7: Analytics — PostHog (Mobile)

**Files:**
- Create: `mobile/lib/posthog.ts`
- Modify: `mobile/app/_layout.tsx`
- Modify: `mobile/package.json` (via npm install)

### Step 1: Install PostHog for React Native

Run: `npm install posthog-react-native -w mobile`

### Step 2: Create mobile/lib/posthog.ts

```typescript
import PostHog from 'posthog-react-native';

const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;

export const posthog = POSTHOG_KEY
  ? new PostHog(POSTHOG_KEY, {
      host: 'https://us.i.posthog.com',
    })
  : null;
```

### Step 3: Wrap mobile layout with PostHogProvider

Update `mobile/app/_layout.tsx` — add the PostHog provider wrapping the app:

```tsx
import { PostHogProvider } from 'posthog-react-native';
// ... existing imports ...
import { posthog } from '@/lib/posthog';

export default function RootLayout() {
  const inner = (
    <SafeAreaProvider>
      <AuthProvider>
        <TasksProvider>
          <ProjectsProvider>
            <TagsProvider>
              <TaskTagsProvider>
                <RootLayoutNav />
              </TaskTagsProvider>
            </TagsProvider>
          </ProjectsProvider>
        </TasksProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );

  if (posthog) {
    return <PostHogProvider client={posthog}>{inner}</PostHogProvider>;
  }

  return inner;
}
```

### Step 4: Commit

```bash
git add mobile/lib/posthog.ts mobile/app/_layout.tsx mobile/package.json
git commit -m "feat: add PostHog analytics for mobile"
```

---

## Task 8: Environment Variable Documentation

**Files:**
- Modify: `.env.example` (or create if missing)

### Step 1: Add new env vars to .env.example

Append the following to the root `.env.example`:

```bash
# BetterStack (Logtail) — Error Tracking
NEXT_PUBLIC_BETTERSTACK_SOURCE_TOKEN=

# PostHog — Analytics
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
EXPO_PUBLIC_POSTHOG_KEY=
```

### Step 2: Commit

```bash
git add .env.example
git commit -m "docs: add new env vars for BetterStack and PostHog"
```
