# Mobile MVP Analysis — Prioritized Action List

_Scope: Android Play Store submission (iOS not targeted yet). Analysis date: 2026-03-14._

---

### 🔴 Critical (Blocks Store Approval)

**1. App icon has an alpha channel — Play Store rejects transparent icons.**
`mobile/assets/icon.png` is 1024x1024 RGBA (color type 6). The file carries an alpha channel. If any pixels are actually transparent this will be a hard rejection on Play Store. Same applies to `assets/icons/adaptive-icon.png` (also RGBA). You need to flatten the main icon to RGB with a solid background color before submitting. Run `pngcheck` or open in Photoshop/GIMP and export as RGB PNG. The adaptive icon foreground is allowed to have transparency since it composites over `backgroundColor: '#087f8c'` — that one is fine. The `icon` field in `app.config.js` (line 76) is the one used for the Play Store listing icon and must be opaque.

**2. Notification permissions requested on cold launch before any context is established.**
`mobile/app/_layout.tsx:178` calls `Notifications.requestPermissionsAsync()` unconditionally in a `useEffect` that fires on every cold launch, before the user has authenticated or used any feature. On Android 13+ this triggers a system permission dialog with no explanation. Play Store policy and Google's own UX guidelines both recommend requesting permissions contextually (after first task created, or from Settings). This won't cause an outright rejection on its own, but reviewers flag it regularly and it has caused rejections when paired with other issues. More importantly, users who deny on cold launch can never be re-asked — they'd have to go to Settings manually. Move the `requestPermissionsAsync()` call to after the user has experienced the feature that needs it (e.g., when they toggle a notification type in Settings, or after creating their first task).

---

### 🟡 High (Affects Retention or Revenue)

**3. No monetization layer — app is fully free with no revenue path.**
No RevenueCat, no IAP, no Stripe, no subscription gating anywhere in the codebase. This isn't a rejection risk (free apps are fine), but it means no revenue and no upgrade path at launch. If you ever add paid features post-launch, you'll need to retrofit IAP via RevenueCat before submitting an update. Worth deciding now whether the first release is intentionally freemium or whether you want to ship a basic paywall in v1.

**4. No test credentials documented for Play Store reviewers.**
The Play Store submission form has a mandatory "Test credentials" section if login is required to use the app. There's no reviewer account configured anywhere in the codebase or eas.json. Before submitting, create a dedicated test account (e.g., `reviewer@scopedin.app`) with a known password and include it in the Play Console submission notes. Forgetting this causes reviewers to bounce the app with "unable to test" — very common rejection reason.

**5. No feature graphic asset for Play Store listing.**
`store-screenshots/` has phone and tablet-10 screenshots (5 each, good) but no 1024x500 feature graphic. This is required for the Play Store listing. Without it you cannot publish. Create a landscape banner image at exactly 1024x500px.

---

### 🟢 Medium (Quality / Post-Launch)

**6. No in-app user feedback mechanism.**
There's no in-app rating prompt (`expo-store-review`) or feedback channel. After launch, your only signal is star ratings and crash reports. Consider adding a `expo-store-review` prompt after a meaningful action (e.g., 3rd task completed). Android 13 won't let you open the Play Store review sheet without the review API.

**7. iOS Apple Sign In not implemented — not blocking now, but will be required for iOS launch.**
`mobile/app/auth/index.tsx` offers Google and GitHub OAuth. `AuthContext.tsx:16` has `'apple'` in the provider union type but it's never rendered as a button. Apple requires Sign In with Apple whenever any third-party OAuth is present. `app.config.js` has a TODO comment about `associatedDomains` for Apple Developer. When iOS submission happens, this must be added before submission — not an afterthought. `mobile/hooks/useForceUpdate.ts:9` also has a TODO for App Store URL.

**8. Privacy policy is linked but Terms of Service URL may not be live.**
`settings.tsx:354` links to `https://scopedin.app/terms`. Confirm this URL returns a real document — Play Store reviewers will check it. `https://scopedin.app/privacy` is also linked on auth screens — confirm both are live before submitting.

---

### ✅ Good

- **Payments**: No Stripe or web payment flows in the mobile app. No risk of payment-related rejection.
- **Privacy policy**: Linked on both sign-in (`auth/index.tsx:94`) and sign-up (`sign-up.tsx:103`) screens, and in Settings.
- **Terms of service**: Linked in Settings (`settings.tsx:354`) under a dedicated Legal section.
- **Account deletion**: Full account deletion flow implemented via `delete-account` edge function, accessible from Settings. This is a Play Store requirement since Nov 2023 and it's done correctly.
- **Auth implementation**: Supabase auth is solid — chunked SecureStore for Android 2KB limit (`supabase-client.ts`), offline guard in `AuthContext.tsx:76` (doesn't clear session on offline token refresh failure), stale refresh token handled gracefully.
- **OTA + force update**: `useOTAUpdate.ts` checks on launch with 10s timeout; `useForceUpdate.ts` reads `android_min_version` from Supabase; both are wired in `_layout.tsx`. The gap between store updates and user fixes is covered.
- **Error tracking**: Sentry wired via `@sentry/react-native` with `debug: false` (`_layout.tsx:45`); BetterStack structured logs via `@logtail/browser`. `Sentry.wrap(RootLayout)` at `_layout.tsx:237` catches JS crashes at the root.
- **Analytics**: PostHog configured with `disabled: !isPostHogConfigured || __DEV__` (`posthog.ts:31`) — no dev noise. Critical funnel events tracked: `user_signed_up`, `user_signed_in`, `task_created`, `task_completed`, `ai_insights_viewed`. Screen tracking via `usePathname` in `_layout.tsx:94`.
- **Offline resilience**: SQLite-first with sync on reconnect/foreground/30s interval. Offline auth guard in place. Pull-to-refresh disabled when offline (`index.tsx`). "No connection" empty state in TasksListView.
- **Notifications (functionality)**: `expo-notifications` configured with `expo-notifications` plugin in `app.config.js`. Expo manages FCM registration for Android automatically — no manual `google-services.json` required. Handler, categories, and response listener all set up in `notifications/setup.ts`. Permission-denied case handled in Settings (`settings.tsx:49`).
- **Store screenshots**: 5 screenshots for phone and 5 for tablet-10 in `store-screenshots/`. Covers both phone and 10" tablet requirements for Play Store.
- **Android-specific assets**: Adaptive icon configured with foreground + `backgroundColor` in `app.config.js`. Package ID set (`com.cwharris77.ScopedIn`). `autoIncrement: true` on production build profile.
