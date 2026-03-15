# Mobile MVP Analysis — Prioritized Action List

> Generated 2026-03-15 from `mobile-mvp-analyzer` skill audit

## 🔴 Critical (Blocks Store Approval)

1. **App icon alpha channel** — `mobile/assets/icon.png` is RGBA (has transparency). Apple rejects icons with alpha. Must flatten to RGB with solid background. — `mobile/assets/icon.png`

2. **ATT declared but never called** — `NSUserTrackingUsageDescription` is set in `mobile/app.config.js:95-96` but `requestTrackingAuthorization` is never called anywhere. Declared-but-unused ATT = rejection. Either implement the prompt or remove the key. Since PostHog uses IDFV (not IDFA), removing is the correct fix. — `mobile/app.config.js:93-97`

3. **Apple Sign-In missing** — Google and GitHub OAuth exist but no Apple Sign-In button on the auth screen. Apple requires it when any third-party social login is offered. AuthContext already supports `'apple'` provider, just needs the button. — `mobile/app/auth/index.tsx` *(Deferred: no Apple developer account yet)*

## 🟡 High (Affects Retention or Revenue)

4. **Play Store feature graphic missing** — 1024×500 feature graphic is **required** to publish on Google Play. Not present in `mobile/assets/` or `store-screenshots/`. — *Design asset needed*

5. **Notification permission on cold launch** — `Notifications.requestPermissionsAsync()` fires in root layout `useEffect` (`mobile/app/_layout.tsx:177-179`) with no prior context or explanation. Best practice: defer until user engages with a notification-related feature. — `mobile/app/_layout.tsx:177-179`

6. **`app_config` not in Supabase generated types** — `useForceUpdate.ts:30` casts `supabase as any` to query `app_config`. Should regenerate types to include this table. — `mobile/hooks/useForceUpdate.ts:27-34`

7. **iOS store URL TODO** — `useForceUpdate.ts:8-9` has a TODO for App Store URL. Force update only works for Android currently. — `mobile/hooks/useForceUpdate.ts:7-9` *(Deferred: no Apple developer account)*

8. **No dedicated password reset flow** — Magic link on the password screen acts as recovery (`mobile/app/auth/password.tsx:90-95`). Works but not obvious to users. — *Low urgency for MVP*

## 🟢 Medium (Quality / Post-Launch)

9. **Sync error paths don't log to Sentry** — `useSyncStatus.ts` has `syncError` state but doesn't call `logger.error()` or Sentry on sync failures. Silent failures during sync = invisible data loss. — `mobile/hooks/useSyncStatus.ts`

10. ~~**`VIEW_MODE_CHANGED` PostHog event unused**~~ — Actually used in web (`web/components/TasksPageContent.tsx:74`). Not a mobile event. No action needed.

11. **No in-app alerting config** — Sentry and BetterStack alert rules must be configured in their dashboards. No code-side action needed, but verify dashboards have alerts for crash spikes and error rates.

12. **`NSPrivacyAccessedAPITypes` is empty** — `mobile/app.config.js:98-99`. If the app uses any required-reason APIs (file timestamp, disk space, user defaults, boot time), they must be declared. Verify against Apple's list. — `mobile/app.config.js:98-99`

## ✅ Good

- **Auth**: Chunked SecureStore (Android 2KB limit), offline guard preserves session, OAuth + email/password + magic link. Solid.
- **Analytics**: PostHog configured with dev guard (`disabled: __DEV__`). 18+ events covering full funnel — signup, task CRUD, projects, tags, goals, AI insights, screen tracking.
- **Notifications**: Local notifications for overrun/due-date/nudge. Permission denied handling with "Go to Settings" alert. Categories with action buttons.
- **Error tracking**: Sentry + Logtail wired in `_layout.tsx`. `debug: false`. Logger used in auth and callback error paths.
- **Offline**: SQLite-first writes, sync on reconnect/foreground/30s. Offline empty states. Pull-to-refresh disabled offline. Auth preserved offline.
- **OTA + Force update**: `useOTAUpdate` with timeouts + splash overlay. `useForceUpdate` reads `app_config.android_min_version` from Supabase.
- **Privacy policy & Terms**: Live at `scopedin.app/privacy` and `scopedin.app/terms`. Linked in auth screens and settings.
- **Test credentials**: Seed data with 4 test accounts in `supabase/seeds/auth_users_seed.sql`.
- **Store screenshots**: Phone and tablet screenshots present in `store-screenshots/`.
- **CI/CD**: GitHub Actions CI on main. EAS Android build workflow scoped to `mobile/**`.
