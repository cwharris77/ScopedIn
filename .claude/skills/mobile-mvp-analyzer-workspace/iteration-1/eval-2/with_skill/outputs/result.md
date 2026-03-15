## Mobile MVP Analysis — Prioritized Action List

### 🔴 Critical (Blocks Store Approval)

1. **Apple Sign-In not implemented** — Google and GitHub OAuth are available in the auth UI (`mobile/app/auth/index.tsx:63-80`), but no Apple Sign-In button is rendered. The `AuthContext` type signature includes `'apple'` as a valid provider and `posthog.ts` even lists it in `AUTH_METHODS`, but it is never surfaced to users. Apple requires "Sign in with Apple" whenever any third-party social login is offered. This will block iOS launch and should be addressed before submitting to the App Store. Fix: add `expo-apple-authentication` and wire up the Apple button in `mobile/app/auth/index.tsx`.

2. **Notification permissions requested on cold launch** — `Notifications.requestPermissionsAsync()` is called unconditionally in `mobile/app/_layout.tsx:178` immediately at root mount, before the user has seen any value from the app. Apple's HIG and App Store review guidelines flag permission dialogs on first launch as a common rejection reason. Fix: gate the request behind a meaningful moment (e.g., when the user first creates a task or enables a notification toggle in Settings).

3. **App icon has transparency (RGBA)** — `mobile/assets/icon.png` is `1024x1024, 8-bit/color RGBA`. The App Store requires the 1024x1024 icon to have no alpha channel. An RGBA icon with transparency will be rejected by Apple's automated submission checks. Fix: flatten the icon to RGB before submission.

### 🟡 High (Affects Retention or Revenue)

4. **No monetization layer** — There is no RevenueCat integration, no IAP, and no subscription gate anywhere in the codebase. The app is currently entirely free with no revenue model implemented. If Cooper ever adds paid features, in-app purchases must use platform billing (RevenueCat is the standard Expo path). Not a current blocker, but planning this before adding any paid feature is critical — retrofitting IAP is painful.

5. **No Terms of Service link** — A Privacy Policy link is present on both auth screens (`mobile/app/auth/index.tsx:94` and `mobile/app/auth/sign-up.tsx:103`), but there is no Terms of Service link. Most app store reviewers and legal requirements for apps that create accounts require ToS acceptance. Fix: add a ToS URL and link it alongside the Privacy Policy.

6. **Notification permissions not tied to user intent** — Related to item 2, but distinct: there is no first-time prompt explaining _why_ the app needs notifications before requesting. Users who dismiss the system dialog cannot be re-prompted. The settings screen (`mobile/app/(tabs)/settings.tsx:47-58`) handles the denied state correctly (shows an alert directing to device settings), but the initial ask is cold. Fix: add a pre-permission rationale screen or bottom sheet.

7. **No FCM/APNS push token registration** — The app uses `expo-notifications` for local notifications only. There is no call to `Notifications.getExpoPushTokenAsync()` or `Notifications.getDevicePushTokenAsync()`, and no token is stored in Supabase. This means server-side push (e.g., reminders triggered by Supabase functions, collaboration features, or re-engagement campaigns) is not possible. Not a blocker today, but limits post-launch growth levers significantly.

8. **No in-app user feedback mechanism** — There is no feedback form, support email link, or in-app rating prompt. Post-launch, users who hit bugs or have questions will leave 1-star reviews instead of reaching Cooper directly. Fix: add a support email link in Settings and consider `expo-store-review` for a post-completion rating nudge.

### 🟢 Medium (Quality / Post-Launch)

9. **`userInterfaceStyle: 'light'`** — `mobile/app.config.js:77` locks the app to light mode only. Users who prefer dark mode will get light mode forced on them. The splash screen and icons support dark variants (`splash-icon-dark.png`, `ios-dark.png`), suggesting dark mode was planned. Fix: change to `'automatic'` and audit NativeWind color classes for dark mode compatibility.

10. **`app_config` table missing from generated Supabase types** — `mobile/hooks/useForceUpdate.ts:30` has a `// TODO: remove as any` comment because the `app_config` table is not included in the generated types in `shared/types/supabase.ts`. This is a type-safety gap. Fix: run `npm run generate-types` after confirming the migration for `app_config` is reflected in the remote schema.

11. **No post-launch monitoring dashboard defined** — Sentry, BetterStack logs, and PostHog are all wired up, but there is no documented runbook for what to check in the first 21 days after launch. No alerting thresholds or funnel drop-off dashboards are set up. Fix: create a PostHog funnel from `user_signed_up` → `task_created` → `task_completed` and set a Sentry alert for error spike thresholds.

12. **iOS Universal Links not configured** — `mobile/app.config.js:4` has a comment `// TODO: Re-add "associatedDomains": ["applinks:scopedin.app"]` blocked on Apple Developer account setup. Without this, email-based auth flows (magic link, email confirmation) fall back to the custom scheme (`scopedin://`) on iOS, which is less reliable and can break in some email clients. This is only relevant if/when iOS is targeted.

### ✅ Good

- **Auth implementation**: Supabase auth is solid. Session management uses a sync `isConnectedRef` to guard offline token refresh failures (`AuthContext.tsx:76`), chunked SecureStore handles Android 2KB limit correctly (`supabase-client.ts:10-64`), and PKCE flow is configured. Stale refresh token errors are handled cleanly.

- **Offline resilience**: SQLite-first write path with `useSyncStatus` orchestrating push/pull on reconnect, foreground, and 30s interval. The `null → true` reconnect edge case is handled (`useSyncStatus.ts:55`). Offline empty state and disabled pull-to-refresh are in place.

- **OTA + Force Update**: `useOTAUpdate.ts` checks on launch with a 10s timeout, blocks launch behind `OTASplashOverlay`, and calls `reloadAsync()` on new update. `useForceUpdate.ts` reads `android_min_version` from Supabase `app_config`. Both skip in `__DEV__`.

- **Error tracking**: Sentry initialized with `debug: false` (`_layout.tsx:45`), wired to BetterStack-compatible DSN, `Sentry.wrap(RootLayout)` applied. `logger.addErrorReporter` sends to both Sentry and Logtail.

- **Analytics coverage**: PostHog disabled in dev (`posthog.ts:31`). Critical funnel events are defined in `shared/constants/posthog.ts` and fired at sign-up, sign-in, task created/started/paused/completed. Screen tracking is manual via `usePathname` in `_layout.tsx:94-102`. User identity set on session change.

- **Privacy policy**: Linked on both auth screens with correct URL (`https://scopedin.app/privacy`).

- **Test credentials**: Seed users `alice@test.com`, `bob@test.com`, `charlie@test.com` with password `password123` exist in `supabase/seeds/auth_users_seed.sql`. Store reviewers can log in.

- **App icon**: 1024x1024 — correct dimensions. Adaptive icon, iOS dark/light/tinted variants, and splash screens are all present in `mobile/assets/icons/`.

- **Notification handling**: Permission denial case handled in Settings (`settings.tsx:47-58`) with Alert directing to device settings. Notification categories (PAUSE / KEEP_GOING) and handler are set up in `notifications/setup.ts`.

- **EAS configuration**: `eas.json` has development/preview/production profiles with `autoIncrement: true` on production. OTA channels are aligned with build profiles.
