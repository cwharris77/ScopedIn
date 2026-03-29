# CLAUDE.md — supabase

Supabase project: migrations, edge functions (Deno), seeds.

## Migration Workflow

```bash
# Write migration file
supabase/migrations/<timestamp>_<description>.sql

# Apply locally
supabase db reset

# Never:
supabase db push   # pushes to remote — will corrupt production
```

Timestamp format: `YYYYMMDDHHmmss`. Migrations apply in order — never edit an existing migration.

After schema changes: `npm run generate-types` to regenerate `shared/types/supabase.ts`.

## Edge Functions

Runtime: Deno. One function per directory under `supabase/functions/<name>/index.ts`.

**Every new function must have an entry in `config.toml`:**
```toml
[functions.my-function]
verify_jwt = true   # user-facing (validates Supabase JWT)
# verify_jwt = false  # external webhooks (RevenueCat, etc.)
```
Without this entry, the GitHub integration will not auto-deploy the function to production.

## Shared Utilities (`_shared/`)

Always import from `_shared/` — never duplicate this logic in functions:

- **`auth.ts`** — `extractBearerToken(req)`, `isAnonKeyToken(token)` — check these in every user-facing function to return 401 for unauthenticated requests
- **`cors.ts`** — `getCorsHeaders(req)` — required for browser clients
- **`llm.ts`** — `runRecipe(recipe, vars)` — Groq calls via the recipe pattern

## AI Features (Groq)

All AI features use Groq (`GROQ_API_KEY` in `supabase/.env`). Pattern: define a `*Recipe` object with `model`, `systemPrompt`, `userPrompt`, and `schema`, then call `runRecipe(recipe, vars)` from `_shared/llm.ts`.

`analyze-tasks/insights.ts` is deterministic (`buildInsights()`) — no Groq call. Narration via Groq is optional (graceful fallback if key absent).

## RLS Patterns

```sql
-- Always use correlated subquery form:
USING ((SELECT auth.uid()) = user_id)
-- Never bare:
USING (auth.uid() = user_id)  -- re-evaluates per row
```

Every table needs:
1. `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`
2. Policies for SELECT / INSERT / UPDATE / DELETE
3. `CREATE INDEX idx_<table>_user ON <table>(user_id)`

## Multi-Step Transactions

Use `SECURITY DEFINER` RPCs for any operation that touches multiple tables or requires atomicity. Use `SELECT ... FOR UPDATE` inside the function to serialize concurrent access.

## Functions

| Function | Purpose | `verify_jwt` |
|----------|---------|--------------|
| `analyze-tasks` | AI insights (deterministic + optional Groq narration) | `true` |
| `extract-tasks` | Document → task extraction via Groq (Pro only) | `true` |
| `suggest-task` | AI task suggestion | `true` |
| `delete-account` | Hard delete user data | `true` |
| `revenuecat-webhook` | Subscription event handler | `false` |

## Seeds

`supabase/seeds/` — applied by `supabase db reset`. Use `ON CONFLICT ... DO NOTHING` to make seeds idempotent.
