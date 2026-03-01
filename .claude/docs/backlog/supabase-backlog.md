# Supabase / Postgres Backlog

> Prioritized audit of the database schema, RLS policies, indexes, and data access patterns.
> Based on Supabase best-practices skill + direct review of all migrations and shared hooks.

---

## P0 — Critical (data integrity / security)

- [x] **Bare `auth.uid()` in RLS policies on newer tables**
  Four tables use `auth.uid() = user_id` instead of `(SELECT auth.uid()) = user_id`.
  This causes Postgres to re-evaluate `auth.uid()` once per row instead of once per query, defeating the optimization Supabase explicitly recommends.
  Affected tables & migrations:
  - `user_profiles` — `20260215200000_create_user_profiles.sql` line 12
  - `user_goals` — `20260219200000_add_goals_and_milestones.sql` lines 30–31
  - `goal_checkpoints` — lines 58–64 of the same file
  - `user_milestones` — lines 86–91 of the same file

  Fix: `USING ((SELECT auth.uid()) = user_id)` on all four.

- [x] **`tasks` INSERT policy missing `TO authenticated`**
  The original `"Enable insert for users based on user_id"` policy (`20260208050048_remote_schema.sql` line 92) doesn't specify a role. All other policies on `tasks` have `TO authenticated`. Without it the policy applies to the `anon` role too — the `auth.uid()` check stops anonymous inserts in practice, but the inconsistency is a footgun.

- [x] **`tasks.status` and `tasks.category` lack CHECK constraints**
  Both are plain `text` columns with no enforcement. Any string can be inserted. `status` should be `CHECK (status IN ('pending', 'running', 'paused', 'completed'))`. `category` is also unconstrained and is being phased out by tags (see P2 item below).

- [x] **`daily_logs` written client-side — silent divergence risk**
  The comment in `20260214200004_create_daily_logs_table.sql` says "Populated by the app when tasks are completed (or by a cron function later)." If the client crashes, loses connection, or the app is backgrounded between task completion and the log write, analytics drift silently from reality. This should be a database trigger on `tasks` or a server-side edge function invoked on completion — not a best-effort client write.

---

## P1 — High (performance / reliability)

- [ ] **`useTasks` fetches all tasks with no limit or pagination**
  `shared/hooks/useTasks.tsx:30` — `select("*").eq("user_id", ...)` with no date range, no status filter, no limit. For active users who accumulate completed tasks over months this becomes a large payload on every app open. Completed tasks beyond some rolling window (e.g. 90 days) should be fetched lazily or via `fetchCompletedTasksInRange`.

- [ ] **No index on `tasks(user_id, created_at DESC)`**
  `useTasks.fetchTasks` orders results by `created_at DESC`. The existing `idx_tasks_user_status (user_id, status)` covers the filter but Postgres still needs to sort after the index scan. For users with many tasks this becomes an in-memory sort. A covering index `(user_id, created_at DESC)` or inclusion of `created_at` in the status composite index would eliminate this.

- [ ] **`due_date` column has no index**
  `20260221200000_add_due_date_to_tasks.sql` adds the column but no index. Any query filtering or sorting by due date (e.g. "tasks due this week") does a sequential scan filtered by user. Add `CREATE INDEX idx_tasks_user_due ON public.tasks (user_id, due_date) WHERE due_date IS NOT NULL`.

- [ ] **`admin_users` view has N+1 correlated subqueries**
  `20260222210001_admin_users_view.sql` — two correlated subqueries per row (`task_count`, `project_count`). For N users that's 2N extra queries per admin panel load. Replace with `LEFT JOIN ... GROUP BY` or aggregate CTEs.

- [ ] **`get_admin_metrics()` runs 12 sequential full-table scans**
  `20260222200002_admin_metrics_function.sql` — each `SELECT count(*)` is an independent scan. Fine for a handful of users; will degrade as the dataset grows. Consider materializing metrics into a `admin_metrics_cache` table refreshed by a scheduled function, or at minimum combining related counts with `FILTER` clauses in a single scan.

- [ ] **`startTask` / `pauseTask` are not atomic**
  `shared/hooks/useTasks.tsx:174–217` — starting a task does two sequential DB writes: pause the running task, then start the new one. If the second fails (network drop, timeout), the running task is paused but no task is started. The app shows no running task. Wrapping these in a Postgres function (called via RPC) or at minimum rolling back the optimistic state on any partial failure would prevent this.

- [ ] **Types not regenerated after goals migration — `supabase as any` cast**
  `shared/hooks/useGoals.tsx:7` — `const db = supabase as any` because `user_goals`, `goal_checkpoints`, and `user_milestones` were added after the last `npm run generate-types` run. This bypasses all type safety for three tables. Run `npm run generate-types` and remove the cast.

---

## P2 — Medium (schema hygiene / tech debt)

- [ ] **`tasks.category` column is dead code**
  `20260214200002_create_tags_tables.sql` notes "User-defined tags replace the hardcoded category column over time." The `category text DEFAULT 'work'` column still exists on `tasks`. It has no index, no FK, and no relationship to the tags system. Either formally drop it in a migration or document that it's retained for legacy data. Its continued existence means new code can accidentally use it.

- [ ] **`tasks` has no `updated_at` column**
  No timestamp of the last modification. Makes cache-busting, sync logic, and auditing harder. Add `updated_at timestamptz DEFAULT now()` with a `BEFORE UPDATE` trigger (same pattern as `user_profiles.handle_user_profile_updated_at`).

- [ ] **`user_goals` uses `FOR ALL` RLS policy**
  `20260219200000_add_goals_and_milestones.sql:28–31` — `FOR ALL` is convenient but hides missing operation-specific coverage and makes it harder to add per-operation restrictions later (e.g. preventing users from updating goals to reference another user's project). Prefer explicit SELECT / INSERT / UPDATE / DELETE policies.

- [ ] **`task_analyses` has no DELETE policy**
  Users can view and insert analyses but cannot delete them. No pruning mechanism means the table grows indefinitely. Either add a user DELETE policy or implement server-side retention (e.g. keep only the last N analyses per user).

- [ ] **`goal_checkpoints` has no UPDATE or DELETE policy**
  Only SELECT + INSERT are defined. If a checkpoint needs to be corrected or removed (e.g. goal was deleted, window recalculated), there's no path. The cascade from `goal_id` handles FK cleanup, but standalone corrections require service-role access.

- [ ] **Realtime enabled on `tasks` but not consumed**
  `20260208050048_remote_schema.sql:116` — `ALTER PUBLICATION supabase_realtime ADD TABLE ONLY tasks`. The app uses manual refetch, not Supabase realtime subscriptions. The publication adds WAL overhead and Supabase charges for realtime row reads. Either wire up a realtime subscription (which would simplify the multi-device sync story) or remove the publication.

---

## P3 — Low / quick wins

- [ ] **Elapsed time calculated client-side in `pauseTask` / `completeTask`**
  `shared/hooks/useTasks.tsx:130–131, 232–234` — `Math.floor((Date.now() - start) / 1000)`. Susceptible to system clock changes and timer throttling when the app is backgrounded on Android. A server-side RPC `EXTRACT(EPOCH FROM (now() - started_at))::int` would be authoritative, but this is low risk until you have users reporting incorrect task durations.

- [ ] **`templates.use_count` composite index**
  `idx_templates_user ON public.templates (user_id, use_count DESC)` — `use_count` changes on every template use, causing frequent index page writes. A plain `(user_id)` index is sufficient; sort order can be applied at query time. Alternatively, use a partial index on the most-used templates.

- [ ] **`tasks` INSERT policy missing explicit role (consistency)**
  Already noted in P0 as a security concern, but also worth fixing for consistency: every other policy on `tasks` specifies `TO authenticated`. The INSERT policy is the only outlier.
