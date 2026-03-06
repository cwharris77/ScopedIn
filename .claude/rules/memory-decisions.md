# Memory: Decisions

Past architectural and design decisions made in this project. Reference for consistency.

| Date | Decision | Rationale |
|------|----------|-----------|
| — | Monorepo with npm workspaces | Share hooks, types, and utils between mobile and web |
| — | `shared/hooks/` owns all Supabase queries | Keeps components free of data-fetching logic |
| — | `shared/utils/fetchCompletedTasksInRange.ts` as parameterized util (not hook) | Handles paginated year-view queries; no state needed |
| — | NativeWind for mobile, Tailwind v4 for web | Familiar API across platforms; no custom style system |
| — | Supabase RLS with correlated subquery form | `(SELECT auth.uid()) = user_id` avoids per-row function re-evaluation |
| — | Chunked SecureStore in mobile Supabase client | Android 2KB limit on SecureStore |
| — | FlatList for mobile lists, .map() for web | Platform APIs differ; no shared list component |
| — | Zod schemas in `shared/validation/` | Single source of truth for task form validation |
| 2026-03-01 | BetterStack error tracking via Sentry SDK (not actual Sentry) | BetterStack provides a Sentry-compatible DSN; use `eas env:create` to set EAS env vars (`eas secret:create` is deprecated) |
| 2026-03-01 | `web/lib/logger.ts` uses `@logtail/browser` for structured logs | Separate from error tracking; needs `NEXT_PUBLIC_BETTERSTACK_TOKEN` env var |
| 2026-03-01 | EAS workflow scoped to `mobile/**` path filter | Avoid triggering Android builds on web-only changes |
| 2026-03-05 | Local DB workflow: write migration file, then `supabase db reset` to apply locally. NEVER use `supabase db push` (pushes to remote). NEVER apply migrations to remote directly. | Cooper's explicit rule |
| 2026-03-06 | No Complete button in task view floating bar | Completion from task list (TaskCard) only; keeps floating bar focused on Start/Pause/Tracked |
