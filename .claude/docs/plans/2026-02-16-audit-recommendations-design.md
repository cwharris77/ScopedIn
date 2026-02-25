# Audit Recommendations Implementation Design

**Date:** 2026-02-16
**Status:** Approved

## Overview

Implement all 5 recommendations from the project audit report to harden ScopedIn for production: auth security, CI/CD, error tracking, E2E testing, and analytics.

## 1. Auth Security

### verify_jwt Re-enablement
- Set `verify_jwt = true` in `supabase/config.toml` for `analyze-tasks` and `delete-account`
- Keep existing manual `getUser()` validation as defense-in-depth
- Supabase gateway rejects unauthenticated requests before code runs

### Security Headers (Next.js)
- Add headers to `web/next.config.ts`: CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy

### Files
- `supabase/config.toml`
- `web/next.config.ts`

## 2. CI/CD Pipeline

### GitHub Actions
- `.github/workflows/ci.yml` triggers on push/PR to `main`
- Jobs: lint (web + mobile), typecheck (mobile), test (vitest + jest), build (next build)
- Node 20, npm ci for caching

### Files
- `.github/workflows/ci.yml` (new)

## 3. Error Tracking — BetterStack (Logtail)

### Web
- Add `@logtail/next` package
- Create `web/lib/logtail.ts` with configured Logtail client
- Add error boundary and server-side error logging

### Mobile
- Add `@logtail/js` package
- Create error boundary component wrapping the app
- Log uncaught exceptions and component errors

### Edge Functions
- Replace `console.log` with structured Logtail logging in `analyze-tasks` and `delete-account`

### Environment Variables
- `NEXT_PUBLIC_BETTERSTACK_SOURCE_TOKEN` (web)
- `BETTERSTACK_SOURCE_TOKEN` (edge functions)

### Files
- `web/lib/logtail.ts` (new)
- `web/app/layout.tsx`
- `web/app/global-error.tsx` (new)
- `mobile/app/_layout.tsx`
- `mobile/components/ErrorBoundary.tsx` (new)
- `supabase/functions/analyze-tasks/index.ts`
- `supabase/functions/delete-account/index.ts`

## 4. E2E Testing — Playwright

### Setup
- Install `@playwright/test` in web workspace
- `web/playwright.config.ts` targeting `http://localhost:3000`
- Core happy-path test: sign in, create task, mark complete, verify dashboard

### CI Integration
- Add Playwright step to CI workflow (install browsers, run tests)

### Files
- `web/playwright.config.ts` (new)
- `tests/e2e/happy-path.spec.ts` (new)
- `web/package.json` (script)
- `.github/workflows/ci.yml` (updated)

## 5. Analytics — PostHog

### Web
- Add `posthog-js` and `posthog-react`
- Create `web/lib/posthog.ts` provider component
- Wrap app layout, auto-capture page views
- Track: sign in, task created, task completed, analysis viewed

### Mobile
- Add `posthog-react-native`
- Initialize in root layout
- Track screen views and key events

### Environment Variables
- `NEXT_PUBLIC_POSTHOG_KEY` (web)
- `NEXT_PUBLIC_POSTHOG_HOST` (web)
- `POSTHOG_API_KEY` (mobile)

### Files
- `web/lib/posthog.ts` (new)
- `web/app/layout.tsx`
- `mobile/app/_layout.tsx`
- `mobile/lib/posthog.ts` (new)
