# Integration Tests for Database Migrations

This directory contains integration tests for Supabase database migrations. These tests verify that migrations work correctly by testing against a real PostgreSQL database.

## Prerequisites

1. **Supabase CLI** installed: `npm install -g supabase`
2. **Docker** running (required for local Supabase)

## Running Integration Tests

### 1. Start Local Supabase Instance

```bash
supabase start
```

This will:
- Start a local PostgreSQL database
- Apply all migrations from `supabase/migrations/`
- Provide a local API at `http://localhost:54321`

The default test anon key is already configured in the test files.

### 2. Run the Tests

Run all integration tests:
```bash
npm run test -- tests/integration/
```

Run specific test file:
```bash
npm run test -- tests/integration/migrations/rls-policies.test.ts
```

Run with coverage:
```bash
npm run test:coverage -- tests/integration/
```

### 3. Stop Local Supabase

```bash
supabase stop
```

## Test Files

### `migrations/rls-policies.test.ts`
Tests for `20260301000001_fix_rls_bare_auth_uid.sql`

Verifies that RLS (Row Level Security) policies use the optimized `(SELECT auth.uid())` pattern:
- ✅ Users can only access their own data
- ✅ Authenticated role enforcement
- ✅ Cross-user access prevention
- ✅ Performance optimization (auth.uid() evaluated once per query)

Covers tables: `tasks`, `user_profiles`, `user_goals`, `goal_checkpoints`, `user_milestones`

### `migrations/check-constraints.test.ts`
Tests for `20260301000002_add_check_constraints.sql`

Verifies CHECK constraints enforce valid values on the `tasks` table:
- ✅ `status`: only accepts 'pending', 'running', 'paused', 'completed'
- ✅ `category`: only accepts 'work', 'coding', 'design', 'meeting', 'personal'
- ✅ `priority`: only accepts 1, 5, 10
- ✅ Rejects invalid values with appropriate error messages
- ✅ Case-sensitive enforcement

### `migrations/daily-logs-trigger.test.ts`
Tests for `20260301000003_daily_logs_trigger.sql`

Verifies the automatic synchronization of `daily_logs` via database triggers:
- ✅ Trigger fires on task completion (INSERT/UPDATE)
- ✅ Accuracy calculation matches `calculatePerTaskAccuracy()` formula
- ✅ Handles task reopening (completed → pending)
- ✅ Recalculates on task deletion
- ✅ Updates both old/new dates when `completed_at` changes
- ✅ Edge cases: null estimates, zero estimates, large datasets

## Environment Variables

The tests use these environment variables (with defaults for local development):

- `SUPABASE_URL` - Supabase API URL (default: `http://localhost:54321`)
- `SUPABASE_ANON_KEY` - Anonymous/public API key (default: local dev key)

For CI/CD, set these to your test project credentials.

## Test Data Cleanup

Each test:
- Creates unique test users (timestamped emails)
- Cleans up its own data in `beforeEach`/`afterAll` hooks
- Uses RLS policies to isolate test data between users

Tests can run in parallel without conflicts.

## Troubleshooting

**Error: "fetch failed" or connection refused**
- Ensure Supabase is running: `supabase status`
- Start it if needed: `supabase start`

**Error: "permission denied" or "row level security"**
- Migrations may not be applied
- Reset database: `supabase db reset`

**Tests timing out**
- Increase timeout in test files or vitest config
- Check database performance with `supabase db logs`

**Type errors**
- Regenerate types after migrations: `npm run generate-types`

## CI/CD Integration

For GitHub Actions or other CI pipelines:

```yaml
- name: Start Supabase
  run: |
    npx supabase start
    npx supabase db reset --db-url postgresql://postgres:postgres@localhost:54322/postgres

- name: Run Integration Tests
  run: npm run test -- tests/integration/
  env:
    SUPABASE_URL: http://localhost:54321
    SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
```

## Additional Tests to Consider

As the project grows, consider adding tests for:
- Migration rollback procedures
- Index performance verification
- Concurrent access patterns
- Database function correctness (stored procedures)
- Foreign key constraint enforcement
- Cascade delete behavior