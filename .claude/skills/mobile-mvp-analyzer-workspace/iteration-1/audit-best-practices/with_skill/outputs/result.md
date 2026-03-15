## Mobile MVP Analysis — Prioritized Action List

### Red Critical (Blocks Store Approval)

1. **No Apple Sign-In** — Google and GitHub OAuth are present (`mobile/app/auth/index.tsx:14`, `mobile/contexts/AuthContext.tsx:90`). Apple sign-in is mandatory for any iOS release if any third-party social login exists. The type signature at `AuthContext.tsx:18` already includes `'apple'` as a valid provider, and `shared/constants/posthog.ts:29` lists `'apple'` in `AUTH_METHODS` — so the intent is there, but `expo-apple-authentication` is not in `mobile/package.json` and the login screen has no Apple button. This blocks iOS App Store submission.

2. **No password reset flow** — The auth screens cover sign-up, sign-in with email/password, and magic link, but there is no "Forgot password?" entry point (`mobile/app/auth/` has no reset screen). Users who forget their password and don't want a magic link have no recovery path. Apple and Google reviewers regularly test this during review.

3. **No test credentials documented** — Nothing in the codebase or docs specifies reviewer credentials. Play Store closed testing already passed, but any future open testing or iOS submission requires working demo credentials in the store submission notes. Not documented anywhere visible.

4. **`associatedDomains` commented out** — `mobile/app.config.js:4` has a TODO noting `"associatedDomains": ["applinks:scopedin.app"]` is removed pending an Apple Developer account. Without this, universal links for email-based auth (confirm email, magic link) cannot deep-link back into the app on iOS. The email redirect at `mobile/lib/supabase-client.ts:101` points to `https://scopedin.app/auth/callback` which requires associated domains to intercept on iOS. This is not a Play Store issue but will block iOS submission.

---

### Yellow High (Affects Retention or Revenue)

5. **No monetization / paywall** — The app has no RevenueCat, no in-app purchase, no subscription gate, and no Stripe integration. This is listed here not because it blocks approval — it doesn't — but because a productivity app with no revenue model has no path to sustainability. If a paid tier is planned, integrate RevenueCat before launch (not after), since retrofitting subscription gates post-launch is painful and risks breaking existing users' expectations.

6. **Notification permissions requested on cold launch** — `mobile/app/_layout.tsx:178` calls `Notifications.requestPermissionsAsync()` inside the root layout `useEffect` with no condition, which means permissions are requested immediately on first app open before the user has seen any value. iOS will show the system permission dialog before the user understands why. Best practice: request after the user has created their first task or taken a meaningful action.

7. **FCM not explicitly configured** — `expo-notifications` handles Android push via FCM under the hood when using Expo's push service, but `app.config.js` has no `googleServicesFile` entry and there's no `google-services.json` in the repo. If you're using Expo's own push service (EAS) this is fine — but if you ever need direct FCM access (e.g., sending from your own server), you'll need to configure this explicitly. Verify your EAS notification configuration covers this.

8. **`tracesSampleRate: 1.0` in production Sentry** — `mobile/app/_layout.tsx:44` sets `tracesSampleRate: 1.0`, meaning 100% of transactions are traced. On a free BetterStack plan this will burn quota fast once you have real users. Reduce to `0.1` (10%) or less for production.

9. **`app_config` Supabase type is `any`-cast** — `mobile/hooks/useForceUpdate.ts:30` casts the supabase client as `any` to query `app_config`. The TODO comment says to run `npm run generate-types` after the migration lands. This is a clean-up item but worth doing before launch so the force-update path is type-safe.

---

### Green Medium (Quality / Post-Launch)

10. **No in-app feedback mechanism** — There is no "Send Feedback", "Rate the app", or support link anywhere in the settings screen (`mobile/app/(tabs)/settings.tsx`). Post-launch, this is the primary channel for catching crashes and UX confusion that Sentry misses. Add a mailto link or Typeform at minimum.

11. **No Play Store feature graphic confirmed** — The 1024x500 Play Store feature graphic is required for store listing. `mobile/assets/` has icon and splash assets but no `feature-graphic.png`. This may exist outside the repo (uploaded directly to the Play Console) but worth verifying before submission.

12. **App Store / Play Store description and screenshots not in repo** — No `store/` or `metadata/` directory exists. If using EAS Submit, having `eas.json` `submit.production` as an empty object means no automated metadata delivery. Consider using Fastlane or at minimum keeping screenshots and descriptions in version control so they're not lost.

13. **Idle nudge background task fires between 9–18 regardless of user timezone** — `mobile/hooks/useNudgeNotifications.ts:142` checks `new Date().getHours()` which uses the device's local time. This is correct. However, the background task fires a notification immediately via `TIME_INTERVAL: 1` second (`line 125`) rather than scheduling it for 10am/2pm as the file comment claims. The check-then-fire pattern means nudges can appear at any time within the 9–18 window whenever the OS runs the background task, not at consistent times.

14. **No user onboarding / empty state for new users** — New users land on the task list with no tasks and no guidance. There is no onboarding flow documented in the current codebase (the backlog references an onboarding plan). Users who sign up and see a blank screen churn immediately. Even a single-screen tooltip or first-task prompt would materially improve D1 retention.

---

### Checkmark Good

- **Supabase auth**: Solid. Chunked SecureStore intact (`mobile/lib/supabase-client.ts`), PKCE flow configured, offline guard prevents false sign-outs when network drops (`AuthContext.tsx:76`), stale refresh token handled gracefully (`line 53`).
- **Error tracking**: Sentry with BetterStack DSN is wired up and wraps the root component (`_layout.tsx:237`). `debug: false` is set correctly (`line 45`). Structured logs via `@logtail/browser` are also shipping.
- **OTA + force update**: `useOTAUpdate` with timeout handling is in place; `useForceUpdate` reads `android_min_version` from Supabase `app_config`. Both are integrated at the root layout level.
- **Analytics**: PostHog is well-instrumented — signup, sign-in, task created/started/paused/completed/deleted, AI insights viewed, screen tracking, and user identification are all firing. Dev guard (`disabled: !isPostHogConfigured || __DEV__`) is correct.
- **Offline resilience**: SQLite bootstrap + sync on reconnect/foreground/30s interval via `useSyncStatus`. Offline empty state and disabled pull-to-refresh are implemented. Auth offline guard is solid.
- **Privacy policy**: Linked on both sign-in (`auth/index.tsx:94`) and sign-up (`auth/sign-up.tsx:105`) screens, and in Settings (`settings.tsx:342`).
- **Terms of service**: Linked in Settings (`settings.tsx:352`) at `https://scopedin.app/terms`.
- **App icon**: 1024x1024 confirmed at `mobile/assets/icon.png`. Adaptive icon, iOS dark/light/tinted variants all present.
- **Notifications infrastructure**: Categories, handler, response listener, and due-date nudges are all implemented and platform-guarded. Android notification channels are configured.
