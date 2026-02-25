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
