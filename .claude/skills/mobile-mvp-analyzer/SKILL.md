---
name: mobile-mvp-analyzer
description: Analyze the ScopedIn codebase against mobile MVP best practices and shipping readiness. Use when asked to "audit the app", "check best practices", "review shipping readiness", "analyze the stack", or "what should I fix before launch". Covers auth, payments, analytics, notifications, store submission requirements, and post-launch readiness. Always invoke before giving any broad assessment of the app's production readiness.
---

# Mobile MVP Analyzer

Analyze the ScopedIn codebase against proven mobile shipping best practices and produce a **prioritized action list** — ordered by impact on shipping successfully and surviving the first month in production.

## Principles Behind This Analysis

These come from 30+ shipped MVPs. The core insight: most apps die between "works on my laptop" and "live in the App Store." Optimize for compliance and shipping, not code perfection.

Key tension to keep in mind: ScopedIn uses Supabase (Postgres, auth, edge functions) rather than the "default" MVP stack (Clerk, MongoDB, Node.js). That's fine — evaluate whether the chosen tools solve the same problems well, not whether they match a specific stack.

## What to Analyze

Explore the codebase to assess each area below. Read the relevant files before drawing conclusions.

### 1. Store Compliance (Highest Risk — Rejection Means Zero Users)

These cause rejections. Check each one:

- **Native payments**: If the app has any paid features, are they using Apple IAP / Google Play Billing (via RevenueCat or equivalent)? Using Stripe for in-app digital purchases = guaranteed rejection.
- **Apple sign-in**: If any social login exists (Google, etc.), Apple sign-in is mandatory for iOS. Check `mobile/app/(auth)/` and auth configuration.
- **App icon alpha channel**: The main `icon` asset must be opaque RGB — RGBA (transparent) icons are rejected by both stores. Check `mobile/assets/icon.png` with `file` or `identify`. Adaptive icon foreground is exempt.
- **iOS privacy manifest accuracy**: `mobile/ios/ScopedIn/PrivacyInfo.xcprivacy` must declare every data type the app actually collects. Cross-check against analytics calls (PostHog, Sentry) — if email or user IDs are sent, they must be declared. A mismatch is a rejection trigger.
- **ATT declaration vs implementation**: If `NSUserTrackingUsageDescription` is in `app.config.js`, the app must actually call `requestTrackingAuthorization`. If it's declared but never called, either remove the key (if only IDFV is used, not IDFA) or implement the prompt.
- **Privacy policy**: Is there a hosted privacy policy URL referenced in the app?
- **Terms of service**: Same — hosted and linked.
- **Test credentials**: Will a reviewer be able to log in and test the app? AI features that require completing tasks first need a pre-seeded demo account with instructions in the reviewer notes.

Files to check: `mobile/app/(auth)/`, `mobile/services/`, `shared/services/`, `app.json`, `eas.json`, `mobile/ios/ScopedIn/PrivacyInfo.xcprivacy`

### 2. Auth Implementation Quality

ScopedIn uses Supabase auth, not Clerk. That's a valid choice — evaluate whether it's solid:

- Are all auth flows implemented (email/password, social, password reset, email verification)?
- Is session management handled correctly? (`mobile/lib/supabase.ts`, `mobile/contexts/AuthContext.tsx`)
- Is the chunked SecureStore implementation intact (Android 2KB limit)?
- Are there edge cases that could leave users stuck (offline login, token expiry)?

### 3. Payments / Monetization Setup

- Is RevenueCat (or equivalent) integrated for in-app subscriptions?
- Is Stripe only used for web/admin flows (correct) and never for in-app digital purchases (required)?
- Are subscription states enforced in the UI?

### 4. Analytics Coverage

Firebase Analytics is free and covers MVP needs. Check what's actually instrumented:

- Is an analytics provider configured? (PostHog, Firebase, or similar)
- Are critical funnel events tracked? (signup, task created, key feature used, subscription converted)
- Is dev-mode guarded so events don't fire in development? Check `posthog.ts` or equivalent.

Files: `mobile/lib/posthog.ts`, `shared/services/`, `mobile/app/`

### 5. Notifications Setup

Push notifications often fail silently in store review. Check:

- Is FCM configured for Android? (Firebase Cloud Messaging)
- Is APNS configured for iOS?
- Are notification permissions requested at the right moment (not on cold launch)?
- Does the app handle the case where permissions are denied?

### 6. Error Tracking & Observability

Apps without crash tracking have no idea why users churn.

- Is Sentry (or BetterStack Sentry-compatible DSN) configured and wired up?
- Is `debug: false` in production Sentry config? (Avoid Metro console noise)
- Are structured logs shipping? (`mobile/lib/logger.ts`)
- Is there any alerting on critical failures?

### 7. Offline Resilience

Mobile users lose connectivity. Check:

- Does the app handle offline gracefully (SQLite sync, empty states, no crashes)?
- Is the offline auth guard in place (can users still access cached data when offline)?
- Is pull-to-refresh disabled when offline?

Files: `mobile/hooks/useSyncStatus.ts`, `mobile/lib/db.ts`, `mobile/contexts/AuthContext.tsx`

### 8. OTA + Force Update Strategy

The gap between "shipped to store" and "users get the fix" is where bugs live.

- Is `expo-updates` configured and the OTA hook in place?
- Is there a force-update mechanism for breaking changes? (`useForceUpdate.ts`)
- Is the `app_config` table in Supabase set up with `android_min_version`?

### 9. Store Submission Assets

Often forgotten until the last minute:

- App icon at 1024x1024, no alpha channel (use `file mobile/assets/icon.png` — must say RGB not RGBA)?
- Play Store feature graphic present (1024x500px) — **required to publish, you literally cannot submit without it**?
- Screenshots for all required device sizes?
- App Store description written and keyword-optimized?
- Age rating, content rating questionnaire completed?

Check `mobile/assets/` and `app.json`.

### 10. Post-Launch Support Readiness

Shipping is the beginning, not the end.

- Is there a plan for the first 21 days (bug reports, store policy updates)?
- Are analytics configured to detect drop-off in critical flows?
- Is there user feedback collection (in-app or otherwise)?

---

## Output Format

Return a **prioritized action list** ordered by impact. Use this structure:

```
## Mobile MVP Analysis — Prioritized Action List

### 🔴 Critical (Blocks Store Approval)
1. [Issue] — [What's missing or wrong] — [File or area to fix]

### 🟡 High (Affects Retention or Revenue)
2. [Issue] — ...

### 🟢 Medium (Quality / Post-Launch)
3. [Issue] — ...

### ✅ Good
- [Area]: [What's in place and why it's solid]
```

Keep each item actionable. Reference specific files and line numbers where relevant. Don't pad — if something is genuinely fine, say so in the ✅ section and move on.
