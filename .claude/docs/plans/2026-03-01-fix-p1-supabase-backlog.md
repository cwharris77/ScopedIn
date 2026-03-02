# Fix P1 Supabase Backlog Items

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Resolve all seven P1 performance/reliability issues flagged in the Supabase backlog.

**Architecture:** Four Supabase migrations (indexes, admin view, metrics function, atomic start_task RPC) + two code changes (useTasks scope filter, useGoals type cast removal after type regen). No new files beyond migrations and the regenerated types.

**Tech Stack:** Supabase migrations (SQL), TypeScript, React hooks, `npm run generate-types`

---

## Task 1: Add missing indexes

**Files:**
- Create: `supabase/migrations/20260301100001_add_missing_task_indexes.sql`

Existing indexes (`20260214200000_add_indexes_to_existing_tables.sql`) cover `(user_id, status)` and `(user_id, completed_at DESC)` but not `created_at` ordering or `due_date` filtering.

**Step 1: Create the migration**

```sql
-- Index for the default useTasks sort: ORDER BY created_at DESC
CREATE INDEX idx_tasks_user_created ON public.tasks (user_id, created_at DESC);

-- Index for due date queries; sparse because most tasks won't have a due date
CREATE INDEX idx_tasks_user_due ON public.tasks (user_id, due_date)
  WHERE due_date IS NOT NULL;
```

Save to `supabase/migrations/20260301100001_add_missing_task_indexes.sql`.

**Step 2: Apply via Supabase CLI**

```bash
npx supabase db push
```

Expected: migration applied successfully, no errors.

**Step 3: Commit**

```bash
git add supabase/migrations/20260301100001_add_missing_task_indexes.sql
git commit -m "perf: add indexes for tasks created_at ordering and due_date filtering"
```

---

## Task 2: Fix admin_users view N+1 correlated subqueries

**Files:**
- Create: `supabase/migrations/20260301100002_fix_admin_users_view.sql`
- Reference: `supabase/migrations/20260222210001_admin_users_view.sql` (original)

The current view runs two correlated subqueries per row. Replace with a single pass using `LEFT JOIN ... GROUP BY`.

**Step 1: Create the migration**

```sql
CREATE OR REPLACE VIEW admin_users AS
SELECT
  p.id,
  u.email,
  p.tier,
  p.created_at,
  coalesce(tc.task_count, 0)    AS task_count,
  coalesce(pc.project_count, 0) AS project_count
FROM user_profiles p
LEFT JOIN auth.users u ON u.id = p.id
LEFT JOIN (
  SELECT user_id, count(*)::int AS task_count
  FROM tasks
  GROUP BY user_id
) tc ON tc.user_id = p.id
LEFT JOIN (
  SELECT user_id, count(*)::int AS project_count
  FROM projects
  GROUP BY user_id
) pc ON pc.user_id = p.id;

-- Preserve permissions
REVOKE ALL ON admin_users FROM anon, authenticated;
GRANT SELECT ON admin_users TO service_role;
```

Save to `supabase/migrations/20260301100002_fix_admin_users_view.sql`.

**Step 2: Apply**

```bash
npx supabase db push
```

**Step 3: Commit**

```bash
git add supabase/migrations/20260301100002_fix_admin_users_view.sql
git commit -m "perf: replace N+1 correlated subqueries in admin_users view with joins"
```

---

## Task 3: Consolidate admin_metrics sequential full-table scans

**Files:**
- Create: `supabase/migrations/20260301100003_fix_admin_metrics_function.sql`
- Reference: `supabase/migrations/20260222200002_admin_metrics_function.sql` (original)

The current function issues 12 independent `SELECT count(*)` statements. Replace with two scans (one on `user_profiles`, one on `tasks`) using `FILTER` clauses, plus two single-row lookups for `projects` and `tags`.

**Step 1: Create the migration**

```sql
CREATE OR REPLACE FUNCTION public.get_admin_metrics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  since_7d  timestamptz := now() - interval '7 days';
  since_30d timestamptz := now() - interval '30 days';
  -- user_profiles aggregates (single scan)
  v_user_count     int;
  v_new_users_7d   int;
  v_new_users_30d  int;
  v_tier_free      int;
  v_tier_pro       int;
  -- tasks aggregates (single scan)
  v_task_count            int;
  v_completed_task_count  int;
  v_completed_tasks_7d    int;
  v_completed_tasks_30d   int;
  v_active_users_7d       int;
  v_active_users_30d      int;
  v_avg_accuracy          numeric;
  -- misc (cheap point lookups)
  v_project_count int;
  v_tag_count     int;
BEGIN
  -- Single pass over user_profiles
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE created_at >= since_7d)::int,
    count(*) FILTER (WHERE created_at >= since_30d)::int,
    count(*) FILTER (WHERE tier = 'free')::int,
    count(*) FILTER (WHERE tier = 'pro')::int
  INTO v_user_count, v_new_users_7d, v_new_users_30d, v_tier_free, v_tier_pro
  FROM user_profiles;

  -- Single pass over tasks + daily_logs (tasks left-joined for accuracy)
  SELECT
    count(*)::int,
    count(*) FILTER (WHERE t.status = 'completed')::int,
    count(*) FILTER (WHERE t.status = 'completed' AND t.completed_at >= since_7d)::int,
    count(*) FILTER (WHERE t.status = 'completed' AND t.completed_at >= since_30d)::int,
    count(DISTINCT CASE WHEN t.status = 'completed' AND t.completed_at >= since_7d  THEN t.user_id END)::int,
    count(DISTINCT CASE WHEN t.status = 'completed' AND t.completed_at >= since_30d THEN t.user_id END)::int
  INTO v_task_count, v_completed_task_count, v_completed_tasks_7d, v_completed_tasks_30d,
       v_active_users_7d, v_active_users_30d
  FROM tasks t;

  SELECT round(avg(accuracy)::numeric, 1)
  INTO v_avg_accuracy
  FROM daily_logs
  WHERE accuracy IS NOT NULL;

  SELECT count(*)::int INTO v_project_count FROM projects;
  SELECT count(*)::int INTO v_tag_count FROM tags;

  result := jsonb_build_object(
    'userCount',           v_user_count,
    'taskCount',           v_task_count,
    'completedTaskCount',  v_completed_task_count,
    'newUsers7d',          v_new_users_7d,
    'newUsers30d',         v_new_users_30d,
    'tierFree',            v_tier_free,
    'tierPro',             v_tier_pro,
    'completedTasks7d',    v_completed_tasks_7d,
    'completedTasks30d',   v_completed_tasks_30d,
    'activeUsers7d',       v_active_users_7d,
    'activeUsers30d',      v_active_users_30d,
    'avgAccuracy',         v_avg_accuracy,
    'projectCount',        v_project_count,
    'tagCount',            v_tag_count
  );
  RETURN result;
END;
$$;
```

Save to `supabase/migrations/20260301100003_fix_admin_metrics_function.sql`.

**Step 2: Apply**

```bash
npx supabase db push
```

**Step 3: Commit**

```bash
git add supabase/migrations/20260301100003_fix_admin_metrics_function.sql
git commit -m "perf: consolidate admin_metrics sequential scans with FILTER aggregates"
```

---

## Task 4: Make startTask atomic via Postgres RPC

**Files:**
- Create: `supabase/migrations/20260301100004_start_task_rpc.sql`
- Modify: `shared/hooks/useTasks.tsx:174–217`

The current `startTask` does: `await pauseTask(runningTask.id)` then a separate UPDATE for the new task. If the second write fails, the app is left with no running task. A single Postgres function in a transaction fixes this.

**Step 1: Create the RPC migration**

The function pauses any currently RUNNING task for this user (accumulating elapsed seconds) and starts the target task, all in one transaction. It returns the two affected rows so the client can update local state.

```sql
CREATE OR REPLACE FUNCTION public.start_task(p_task_id uuid, p_user_id uuid)
RETURNS SETOF tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_running tasks%ROWTYPE;
  v_delta   int;
BEGIN
  -- Find any currently running task for this user (not the target itself)
  SELECT * INTO v_running
  FROM tasks
  WHERE user_id = p_user_id
    AND status = 'running'
    AND id <> p_task_id
  LIMIT 1;

  -- Pause the running task if found
  IF v_running.id IS NOT NULL THEN
    v_delta := GREATEST(0, EXTRACT(EPOCH FROM (now() - v_running.started_at))::int);

    UPDATE tasks SET
      status         = 'paused',
      started_at     = NULL,
      actual_seconds = COALESCE(actual_seconds, 0) + v_delta
    WHERE id = v_running.id
    RETURNING * INTO v_running;

    RETURN NEXT v_running;
  END IF;

  -- Start the target task
  RETURN QUERY
    UPDATE tasks SET
      status     = 'running',
      started_at = now()
    WHERE id = p_task_id
      AND user_id = p_user_id
    RETURNING *;
END;
$$;

-- Only the owning user can call this (SECURITY DEFINER still checks user_id param)
REVOKE ALL ON FUNCTION public.start_task(uuid, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.start_task(uuid, uuid) TO authenticated;
```

Save to `supabase/migrations/20260301100004_start_task_rpc.sql`.

**Step 2: Apply**

```bash
npx supabase db push
```

**Step 3: Update useTasks.tsx startTask**

Replace `startTask` (lines 174–217 of `shared/hooks/useTasks.tsx`) with:

```typescript
const startTask = useCallback(
  async (id: string) => {
    if (!session?.user.id) return { data: null, error: 'No user' };

    // Optimistic update: pause any running task, start this one
    const now = new Date().toISOString();
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id === id) return { ...task, status: TASK_STATUS.RUNNING, started_at: now };
        if (task.status === TASK_STATUS.RUNNING)
          return { ...task, status: TASK_STATUS.PAUSED, started_at: null };
        return task;
      })
    );

    const { data, error } = await supabase.rpc('start_task', {
      p_task_id: id,
      p_user_id: session.user.id,
    });

    if (error) {
      console.error('Error starting task:', error);
      await fetchTasks();
      return { data: null, error };
    }

    // data is an array of updated rows (paused task + started task)
    if (data) {
      const rows = data as Task[];
      setTasks((prev) =>
        prev.map((task) => {
          const updated = rows.find((r) => r.id === task.id);
          return updated ?? task;
        })
      );
    }

    const started = (data as Task[])?.find((r) => r.id === id) ?? null;
    return { data: started, error: null };
  },
  [session?.user.id, fetchTasks]
);
```

Also remove the now-unused `pauseTask` dependency from `startTask`'s dependency array — the new version doesn't call `pauseTask` directly.

**Step 4: Verify TypeScript compiles**

```bash
npm run mobile:typecheck
```

Expected: no type errors.

**Step 5: Commit**

```bash
git add supabase/migrations/20260301100004_start_task_rpc.sql shared/hooks/useTasks.tsx
git commit -m "fix: make startTask atomic via start_task RPC to prevent partial state on network failure"
```

---

## Task 5: Limit useTasks fetchTasks to active + recent completed

**Files:**
- Modify: `shared/hooks/useTasks.tsx:23–42`

`fetchTasks` currently returns every task ever created for the user. Add a filter: only return tasks that are NOT completed, OR were completed within the last 90 days. Completed tasks older than 90 days are already available via `fetchCompletedTasksInRange` when needed (history/analytics views).

**Step 1: Update fetchTasks**

Replace the `fetchTasks` body (lines 23–42 of `shared/hooks/useTasks.tsx`):

```typescript
const fetchTasks = useCallback(async () => {
  if (!session?.user.id) {
    setLoading(false);
    return;
  }

  const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

  setLoading(true);
  const { data, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('user_id', session.user.id)
    .or(`status.neq.completed,completed_at.gte.${cutoff}`)
    .order('created_at', { ascending: false });

  if (error) {
    setError(error);
  } else {
    setTasks(data || []);
  }
  setLoading(false);
}, [session?.user.id]);
```

**Step 2: Verify TypeScript compiles**

```bash
npm run mobile:typecheck
```

**Step 3: Commit**

```bash
git add shared/hooks/useTasks.tsx
git commit -m "perf: limit useTasks to active + last-90-day completed tasks"
```

---

## Task 6: Regenerate Supabase types and remove useGoals `as any` cast

**Files:**
- Modify: `shared/types/supabase.ts` (auto-generated — do not hand-edit)
- Modify: `shared/hooks/useGoals.tsx:7`

The goals migration added `user_goals`, `goal_checkpoints`, and `user_milestones` after the last type generation. The hook works around this with `const db = supabase as any`.

**Step 1: Regenerate types**

```bash
npm run generate-types
```

Expected: `shared/types/supabase.ts` is updated; diff will show new table types for `user_goals`, `goal_checkpoints`, `user_milestones`.

**Step 2: Remove the cast in useGoals.tsx**

Remove lines 5–7:

```typescript
// New tables (user_goals, goal_checkpoints, user_milestones) - types not yet in generated schema
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
```

Then replace all references to `db.from(` with `supabase.from(` in `useGoals.tsx`. There are 7 occurrences (lines 55, 60, 65, 103, 113, 125).

The return types for those queries will now be inferred from the schema. The manual `as UserGoal`, `as GoalCheckpoint`, `as UserMilestone` casts inside the hook can stay for now — they're harmless as long as the schema matches the interface definitions already in the file.

**Step 3: Verify TypeScript compiles**

```bash
npm run mobile:typecheck
npm run web:typecheck
```

Expected: no errors. If the generated types differ from the hand-written interfaces (e.g. a field is `number | null` vs `number`), fix the interface to match the generated type.

**Step 4: Commit**

```bash
git add shared/types/supabase.ts shared/hooks/useGoals.tsx
git commit -m "fix: regenerate types for goals tables and remove supabase as any cast in useGoals"
```

---

## Checklist

- [ ] Task 1: Index migration created, applied, committed
- [ ] Task 2: admin_users view join rewrite created, applied, committed
- [ ] Task 3: admin_metrics FILTER consolidation created, applied, committed
- [ ] Task 4: start_task RPC migration + useTasks.startTask updated, typechecks pass, committed
- [ ] Task 5: useTasks fetchTasks 90-day filter added, typechecks pass, committed
- [ ] Task 6: types regenerated, useGoals as-any cast removed, typechecks pass, committed
- [ ] All backlog P1 items marked as done in `supabase-backlog.md`
