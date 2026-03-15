# App Store Rejection Risk Assessment — ScopedIn

**Date:** 2026-03-14
**Scope:** iOS App Store submission readiness
**Note:** Cooper does not yet have an active Apple Developer account ($99/yr). This assessment covers what must be resolved before any iOS submission.

---

## Blocker: No Apple Developer Account

Before any other issue matters, a paid Apple Developer Program membership is required to submit to the App Store. This is the true gate-keeper. Everything below assumes that gap gets filled.

---

## P0 — Certain Rejection

### 1. Sign in with Apple is missing (Guideline 4.8)

**What's wrong:** The auth screen (`mobile/app/auth/index.tsx:14`) offers Google and GitHub social login. Apple's guideline 4.8 requires that any app offering third-party account login must also offer Sign in with Apple, and it must be displayed at least as prominently as the other options.

The `AuthContext` already accepts `'apple'` as a provider type (`mobile/contexts/AuthContext.tsx:18`) and `signInWithProvider` handles the OAuth flow, but there is no Apple button on the sign-in screen and no `expo-apple-authentication` or `apple-authentication` dependency in `package.json`.

**Fix required:**
- Add `expo-apple-authentication` (or implement via Supabase Apple OAuth).
- Add "Continue with Apple" button to `mobile/app/auth/index.tsx` with the same visual weight as Google and GitHub.
- Configure `usesAppleSignIn: true` in `app.config.js` under `ios:`.
- Set up Apple Sign In in the Supabase dashboard.
- The `associatedDomains` TODO comment in `app.config.js:4` must also be resolved — Apple Sign In requires a registered domain.

---

## P1 — High Probability of Rejection or Store Removal

### 2. Privacy manifest declares no collected data despite collecting email and user IDs

**What's wrong:** `mobile/ios/ScopedIn/PrivacyInfo.xcprivacy` has `NSPrivacyCollectedDataTypes` as an empty array and `NSPrivacyTracking` set to `false`. However, the app does collect and link data to user identity:

- PostHog `identify()` is called with `session.user.id` and `session.user.email` (`mobile/app/_layout.tsx:108-113`).
- The email address is sent as a PostHog user property.

Apple's App Store requires accurate privacy nutrition labels. Submitting with empty collected-data types while the app collects email addresses will either be caught in review or flagged after submission.

**Fix required:** Update `NSPrivacyCollectedDataTypes` in `PrivacyInfo.xcprivacy` and the App Store Connect privacy questionnaire to accurately reflect:
- **Email Address** — collected, linked to identity, used for analytics (PostHog).
- **User ID** — collected, linked to identity.
- **Product Interaction** — touch autocapture is enabled via `captureTouches: true` in `_layout.tsx:206`.

### 3. NSUserTrackingUsageDescription declared but ATT is never requested

**What's wrong:** `app.config.js:95` declares `NSUserTrackingUsageDescription: 'This identifier will be used to deliver personalized productivity insights.'` This string exists in the generated `Info.plist`. However, there is no call to `requestTrackingAuthorization` anywhere in the codebase.

Apple reviewers will notice the declared string and look for the corresponding ATT prompt. If PostHog is using IDFV (Identifier for Vendor) rather than IDFA, the string is unnecessary and should be removed. If it is using any cross-app tracking identifier, the prompt must be implemented.

**Fix required:** Either remove `NSUserTrackingUsageDescription` from `app.config.js` (if IDFA is not used), or implement a proper ATT prompt using `expo-tracking-transparency` before PostHog initializes.

---

## P2 — Likely Reviewer Friction or Post-Launch Rejection

### 4. Sign-up screen does not display Terms of Service

**What's wrong:** `mobile/app/auth/sign-up.tsx` shows a Privacy Policy link but no Terms of Service link. The sign-in screen (`auth/index.tsx`) also only shows Privacy Policy. Apple guideline 5.1.1 requires that apps explain how user data is handled, and reviewers often expect both Privacy Policy and Terms of Service to be accessible before account creation.

The Terms of Service URL (`https://scopedin.app/terms`) exists and returns 200, but it is only reachable from Settings post-login — a reviewer who hits a snag signing in will never find it.

**Fix required:** Add a Terms of Service link to the sign-up and sign-in screens alongside the existing Privacy Policy link.

### 5. EAS production profile has no iOS build configuration

**What's wrong:** `mobile/eas.json` production profile:
```json
"production": {
  "autoIncrement": true,
  "channel": "production"
}
```

There is no `"ios"` block in the production profile. The `development` and `preview` profiles both specify `"ios": { "simulator": true }` for internal builds, but production has nothing. This means there is no explicit App Store distribution type set for iOS.

Additionally, `mobile/ios/ScopedIn/ScopedIn.entitlements` has `aps-environment` set to `development`. EAS typically overrides this when building for App Store distribution, but this has not been exercised yet since no production iOS build exists.

**Fix required:** Add an `ios` block to the production EAS profile with `"distribution": "store"` once the Apple Developer account is active. Verify the entitlements are correctly set to `production` in the resulting build artifact.

### 6. GitHub sign-in on iOS may not work end-to-end

**What's wrong:** GitHub OAuth requires a callback to the app. The `autoVerify: true` intent filter is configured for Android App Links (`android.intentFilters` in `app.config.js`), but the iOS `associatedDomains` entry is commented out with a TODO (`app.config.js:4`). Without Associated Domains entitlement and `apple-app-site-association` on `scopedin.app`, universal links for the OAuth callback will not work on iOS.

Apple reviewers test app functionality. If GitHub OAuth fails silently or opens a broken browser flow, that is a functional defect that can cause rejection.

**Fix required:** Once the Apple Developer account is set up, add `"associatedDomains": ["applinks:scopedin.app"]` to the iOS config, configure the `apple-app-site-association` file on the server, and test the full GitHub OAuth flow on a physical iOS device.

---

## P3 — Minor Issues (Unlikely to Cause Rejection, Worth Fixing)

### 7. `NSLocalNetworkUsageDescription` and `NSBonjourServices` in generated plist

These keys are injected by `expo-dev-client` and only appear in development builds (the production EAS profile does not include `developmentClient: true`). They will not appear in the production build. No action needed, but confirm once a production build artifact is available.

### 8. `userInterfaceStyle` is locked to `'light'`

`app.config.js:75` sets `userInterfaceStyle: 'light'`. Apple does not reject for lack of dark mode, but reviewers note it. This is a UX concern, not a compliance one.

### 9. No demo account for review

Apple reviewers need to be able to log in and test the app. The sign-up flow requires a real email address for confirmation. The App Store Connect submission form should include test credentials (a pre-created account with some tasks already added) so reviewers can immediately access all features including the AI insights tab, which requires completing several tasks before unlocking.

---

## Summary Table

| Priority | Issue | Guideline / Risk |
|----------|-------|-----------------|
| P0 | Sign in with Apple missing | 4.8 — certain rejection |
| P1 | Privacy manifest understates data collection | Privacy nutrition labels — likely rejection or post-launch removal |
| P1 | NSUserTrackingUsageDescription declared, ATT never prompted | Privacy — reviewer flag |
| P2 | No Terms of Service on sign-up/sign-in screens | 5.1.1 — reviewer friction |
| P2 | No iOS production EAS profile configured | Build/submission — not blocking review but must exist |
| P2 | GitHub OAuth callback won't work on iOS (no Associated Domains) | Functional defect — may cause rejection |
| P3 | No demo account for reviewers | Review process friction |

---

## What Is Already in Good Shape

- **Account deletion** is implemented (`supabase/functions/delete-account/index.ts`) and accessible from Settings — Apple requires this for apps with account creation.
- **Privacy Policy** is linked on both sign-in and sign-up screens, and the URL returns 200.
- **Terms of Service** URL exists and works.
- **`ITSAppUsesNonExemptEncryption: false`** is correctly set — avoids export compliance questions.
- **`NSFaceIDUsageDescription`** is set for expo-secure-store biometric access.
- **Background modes** (`fetch`, `processing`) are declared and used legitimately for the idle nudge background task.
- No in-app purchases or subscriptions — no StoreKit review complexity.
- No explicit paywalls or locked features that would raise guideline 3.1 concerns.
