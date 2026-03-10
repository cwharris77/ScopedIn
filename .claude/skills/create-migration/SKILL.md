---
name: create-migration
description: Create a new Supabase migration file following project rules
---

## Rules
- NEVER run `supabase db push` — it pushes to remote
- NEVER apply migrations to remote directly
- Edge functions deploy automatically on merge via CI — never deploy manually
- Write to `supabase/migrations/` with timestamp prefix: `YYYYMMDDHHmmss_description.sql`
- After writing, run `supabase db reset` to apply locally

## Steps
1. Determine next timestamp: run `date +%Y%m%d%H%M%S`
2. Create `supabase/migrations/<timestamp>_<description>.sql`
3. Write SQL following this order: enable RLS → policies (SELECT/INSERT/UPDATE/DELETE) → indexes
4. RLS policies: use `(SELECT auth.uid()) = user_id` (correlated subquery, not bare `auth.uid()`)
5. Every user-scoped table needs `idx_tablename_user` index
6. Run `supabase db reset` to apply and verify locally
7. Run `npm run generate-types` to update `shared/types/supabase.ts`

## Common patterns
```sql
-- Enable RLS
ALTER TABLE my_table ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view own rows" ON my_table FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can insert own rows" ON my_table FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can update own rows" ON my_table FOR UPDATE USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users can delete own rows" ON my_table FOR DELETE USING ((SELECT auth.uid()) = user_id);

-- User index
CREATE INDEX idx_my_table_user ON my_table(user_id);
```
