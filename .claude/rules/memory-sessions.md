# Memory: Sessions

Rolling summary of recent work. Most recent first. Keep last ~10 sessions.

---

## 2026-03-01 — Supabase P0 debt fixes
- Created 3 migrations: `fix_rls_bare_auth_uid`, `add_check_constraints`, `daily_logs_trigger`
- `user_profiles`, `user_goals`, `goal_checkpoints`, `user_milestones` — policies used bare `auth.uid()`, now `(SELECT auth.uid())`
- `tasks` INSERT policy was missing `TO authenticated`
- CHECK constraints on `tasks.status/category/priority` added as `NOT VALID` — validate after confirming clean data
- `daily_logs` was never populated by the app; added trigger `trg_sync_daily_log` + `recalc_daily_log()` function that computes the row from tasks on INSERT/UPDATE/DELETE; accuracy formula mirrors `calculatePerTaskAccuracy()` in `shared/utils/accuracy.ts`
- Seed conflict bug: `daily_logs_seed.sql` used `ON CONFLICT (id) DO NOTHING` — trigger inserts rows with generated UUIDs first, then seed's explicit-UUID inserts collide on `(user_id, date)` unique constraint; fixed to `ON CONFLICT ON CONSTRAINT daily_logs_user_id_date_key DO NOTHING`

## 2026-03-01 — Production readiness: CI/CD, privacy links, observability
- Added privacy policy link (`Linking.openURL('https://scopedin.app/privacy')`) to sign-in and sign-up auth screens
- GitHub Actions CI disabled (branches: none) — not needed yet
- EAS Android build workflow at `mobile/.eas/workflows/build-android.yml` — next to `eas.json`, triggers on `mobile/**` pushes to `main`
- Observability stack: Sentry SDK (web + mobile) → BetterStack Sentry-compatible DSN; BetterStack gives a "Sentry DSN" that works with @sentry/nextjs and @sentry/react-native
- `NEXT_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_SENTRY_DSN` = BetterStack Sentry DSN (only env var needed at runtime; SENTRY_ORG/PROJECT/AUTH_TOKEN are optional, only for source map uploads)
- `web/lib/logger.ts` — `@logtail/browser` for structured log shipping; needs `NEXT_PUBLIC_BETTERSTACK_TOKEN`
- `mobile/lib/logger.ts` — `@logtail/js` for structured log shipping; needs `EXPO_PUBLIC_BETTERSTACK_TOKEN` (add via `eas env:create` — `eas secret:create` is deprecated)
- `withSentryConfig` wrapper added to `web/next.config.ts` (uses SENTRY_ORG/PROJECT env vars, optional)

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
