# Memory: Sessions

Rolling summary of recent work. Most recent first. Keep last ~10 sessions.

---

## 2026-03-01 — Production readiness: CI/CD, privacy links, observability
- Branch: `feat/production-readiness` in `.worktrees/production-readiness`
- Added privacy policy link (`Linking.openURL`) to sign-in and sign-up auth screens
- Enabled GitHub Actions CI on `main` branch (was disabled with `branches: ["none"]`)
- Created `.eas/workflows/build-android.yml` — triggers on `mobile/**` changes to `main`
- Wired BetterStack error tracking: `sentry.client/server/edge.config.ts` already existed, added import to `web/instrumentation-client.ts`
- BetterStack uses Sentry SDK with a BetterStack-compatible DSN (`NEXT_PUBLIC_SENTRY_DSN`) — NOT actual Sentry; `withSentryConfig` wrapper is NOT used
- Created `web/lib/logger.ts` — lazy-initialized `@logtail/browser` logger for structured log shipping (separate from error tracking); needs `NEXT_PUBLIC_BETTERSTACK_TOKEN`
- Web tests (vitest) have a pre-existing esbuild config error unrelated to these changes; mobile tests (83/83) pass
- PR #68: https://github.com/cwharris77/ScopedIn/pull/68

---

## 2026-02-25 — TagChipPicker: fixed "New" button position
- Moved "+ New" button out of chip flow into a header row (label left, button right)
- Added optional `label` prop to `TagChipPicker` — when passed, component renders its own label + button row
- Falls back to inline button when `label` is omitted (backward-compatible)
- Updated both `add-task.tsx` and `edit-task.tsx` to pass `label="TAGS"`

## 2026-02-25 — Due date picker for mobile
- Replaced raw `TextInput` (YYYY-MM-DD) with native `DatePicker` component on add-task and edit-task screens
- New component: `mobile/components/DatePicker.tsx` — uses `@react-native-community/datetimepicker`
- Added `@react-native-community/datetimepicker` to `mobile/package.json` (needs `npm install` + `npx expo prebuild`)
- Styled to match existing form inputs (backgroundTertiary, border, 16px padding, rounded corners)
- Calendar icon, formatted display (e.g. "Mar 5, 2026"), clear button when date is set
- On Android: Material Design date picker dialog; on iOS: spinner (future-proofed)
