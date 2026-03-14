# Groq AI Layer — Design Spec

**Date:** 2026-03-13
**Status:** Approved

---

## Overview

Introduce Groq as the LLM provider across three surfaces:

1. **Insights narration** — Groq narrates deterministic `buildInsights()` output into natural prose, including completion note pattern analysis
2. **Smart task creation** — on-demand suggestions for estimate, tags, and project based on user history
3. **Completion note analysis** — flows through the narration prompt automatically (no separate feature)

---

## Section 1 — Recipe System & LLM Service

### `supabase/functions/_shared/llm.ts`

Deno-compatible LLM runner shared across all edge functions.

```ts
interface Recipe<TInput, TOutput> {
  model: string;
  modelConfig: { temperature?: number; maxTokens?: number };
  systemPrompt: string;
  buildPrompt: (input: TInput) => string;
  postProcess: (raw: string) => TOutput;
  preProcess?: (input: TInput) => TInput;
}

function runRecipe<TInput, TOutput>(
  recipe: Recipe<TInput, TOutput>,
  input: TInput,
  groqApiKey: string,
): Promise<TOutput>
```

`runRecipe` executes: preProcess → buildPrompt → Groq API call (with `AbortController` timeout of 20s) → postProcess. Throws on any failure so callers can catch and fall back.

**JSON parsing in `postProcess`:** All `postProcess` implementations must attempt `JSON.parse` directly first; if that fails, strip markdown fences (` ```json ... ``` `) and retry; then throw if still invalid.

### Recipe definitions

Each feature owns its recipe file alongside the edge function:
- `supabase/functions/analyze-tasks/recipes.ts` — narration recipe
- `supabase/functions/suggest-task/recipes.ts` — suggestion recipe

`_shared/llm.ts` contains only the runner and the `Recipe` type — no prompt logic.

### Groq API

- Base URL: `https://api.groq.com/openai/v1/chat/completions`
- Auth: `Authorization: Bearer ${GROQ_API_KEY}`
- Default model: `llama-3.3-70b-versatile`

### Environment variable setup

`GROQ_API_KEY` is a **one-time manual step** — set it once via:
```bash
supabase secrets set GROQ_API_KEY=<value>
```
This is not handled automatically by merge/CI. It must be set against the linked remote project before deploying. Also add to `supabase/.env` for local `functions:serve`.

---

## Section 2 — Insights Narration + Completion Note Analysis

### Changes to `analyze-tasks`

`buildInsights()` is unchanged — it remains the data computation layer.

After `buildInsights()` runs, `index.ts` calls `runRecipe` with the narration recipe. If Groq succeeds, the narrated output is what gets passed to `consume_ai_credit_and_save` and returned to the client. If Groq fails, the deterministic `buildInsights()` output is used instead (same fallback path, same RPC call, same credit consumed).

```ts
let analysisToSave: InsightsOutput = deterministicInsights;
try {
  analysisToSave = await runRecipe(narrateInsightsRecipe, {
    insights: deterministicInsights, // InsightsOutput from buildInsights()
    data: richerData,                // RicherTaskData — provides accuracy/trend fields for prompt
    activeGoals,
  }, groqApiKey);
} catch (err) {
  console.warn('[analyze-tasks] Groq narration failed, using deterministic fallback:', err);
}
// consume_ai_credit_and_save receives analysisToSave regardless
```

### Narration recipe (`analyze-tasks/recipes.ts`)

Recipe input type: `{ insights: InsightsOutput; data: RicherTaskData; activeGoals: UserGoal[] }`.

- System prompt: `prompts/system.md` (unchanged)
- Analysis prompt: `prompts/analysis.md` with the following variable mapping:

| Template variable | Source |
|---|---|
| `{{overall_accuracy}}` | `data.overallAccuracy` (number on `RicherTaskData`) |
| `{{accuracy_by_project}}` | `data.accuracyByProject` serialized as JSON |
| `{{accuracy_by_tag}}` | `data.accuracyByTag` serialized as JSON |
| `{{trend_summary}}` | `data.trendSummary` |
| `{{active_goals}}` | `activeGoals` serialized as JSON, or `"None"` |
| `{{recent_milestones}}` | `"None"` (milestones are computed post-analysis; omit from prompt) |
| `{{task_data_json}}` | `data.taskDataForPrompt` serialized as JSON |

- Model: `llama-3.3-70b-versatile`, temperature `0.4`
- `postProcess`: strips fences → parses JSON → validates `{ summary, insights, recommendations }` are present → re-attaches `has_patterns` from the original `buildInsights()` output → returns complete `InsightsOutput`
- `preProcess`: none

### Completion notes

Flow automatically — `taskDataForPrompt` already includes `completionNotes` and `prompts/analysis.md` instruction #4 already directs the model to use them. No additional logic needed.

### Fallback

If `runRecipe` throws, `index.ts` catches it, logs a warning, and uses the deterministic output. Credits are consumed regardless (the attempt was made). The `task_analyses` table may hold a mix of Groq-narrated and deterministic rows over time — this is acceptable, as both conform to the same `InsightsOutput` shape.

### Response shape

Identical to today — `{ summary, insights, recommendations, has_patterns, credits_remaining, credits_reset_at }`. No client changes needed.

---

## Section 3 — `suggest-task` Edge Function

**New file:** `supabase/functions/suggest-task/index.ts`

### Request

```
POST /functions/v1/suggest-task
Authorization: Bearer <user-token>
Content-Type: application/json

{ "title": "Fix login bug" }
```

### Flow

1. Auth (same pattern as `analyze-tasks`)
2. Fetch user tier from `user_profiles`
3. Atomically check + record rate limit via `check_suggestion_rate_limit(p_tier)` SECURITY DEFINER RPC (uses `auth.uid()` internally — no user ID parameter):
   - Counts rows in `suggestion_requests` for the authenticated user in last 60 min
   - If under limit: inserts new row and returns `{ allowed: true }`
   - If over limit: returns `{ allowed: false }` without inserting
   - Free tier: max 20/hr → 429 with `{ error_type: 'RATE_LIMITED' }` if exceeded; Pro tier: unlimited
4. Fetch last 30 completed tasks (title, estimated_minutes, actual_seconds, tags, project)
5. Fetch full list of user's active tags and projects (for prompt constraints and response validation)
6. `runRecipe(suggestTaskRecipe, { title, taskHistory, availableTags, availableProjects }, groqApiKey)`
7. Return suggestion

Using an RPC for step 3 prevents race conditions where concurrent requests all pass the count check before any insert lands (same pattern as `consume_ai_credit_and_save`).

### Response

```ts
// Exported from shared/services/llm/service.ts as SuggestTaskResponse
interface SuggestTaskResponse {
  estimatedMinutes: number;
  suggestedTags: string[];         // names from the user's existing tags only
  suggestedProject: string | null; // name from the user's existing projects, or null
  confidence: 'low' | 'medium' | 'high';
}
```

`SuggestTaskResponse` is added to `shared/services/llm/service.ts` so both mobile and web can import it without duplication.

### Suggestion recipe (`suggest-task/recipes.ts`)

- System prompt: concise task estimation assistant instruction
- Prompt: user's task history grouped by project/tag with typical durations + full list of available tag names + full list of available project names + new task title. The model is instructed to only suggest tags and projects from the provided lists.
- Model: `llama-3.3-70b-versatile`, temperature `0.3`
- `postProcess`: strips fences → parses JSON → validates response shape (throws if fundamentally invalid) → clamps `estimatedMinutes` (`< 1` → `1`, `> 480` → `480`; never throws on out-of-range) → drops any `suggestedTags` not in `availableTags` silently → sets `suggestedProject` to null if not in `availableProjects`

### Rate limit RPC + table

```sql
-- Migration
create table suggestion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_suggestion_requests_user_created
  on suggestion_requests(user_id, created_at desc);

-- RLS: users can only select their own rows; insert is via RPC only
alter table suggestion_requests enable row level security;
create policy "users can view own suggestion requests"
  on suggestion_requests for select
  using ((select auth.uid()) = user_id);

-- SECURITY DEFINER RPC for atomic check + insert.
-- Uses auth.uid() internally — p_tier is the only caller-supplied parameter.
-- Consistent with consume_ai_credit_and_save pattern.
create or replace function check_suggestion_rate_limit(
  p_tier text,
  p_limit int default 20
) returns jsonb
language plpgsql security definer as $$
declare
  v_user_id uuid := auth.uid();
  v_count int;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_tier = 'pro' then
    insert into suggestion_requests(user_id) values (v_user_id);
    return jsonb_build_object('allowed', true);
  end if;

  select count(*) into v_count
  from suggestion_requests
  where user_id = v_user_id
    and created_at > now() - interval '1 hour';

  if v_count >= p_limit then
    return jsonb_build_object('allowed', false);
  end if;

  insert into suggestion_requests(user_id) values (v_user_id);
  return jsonb_build_object('allowed', true);
end;
$$;
```

**Fallback:** if `runRecipe` throws, return `null`. Client treats `null` as "suggestions unavailable" — form works normally without them.

---

## Section 4 — Client Integration

### Shared type

`SuggestTaskResponse` exported from `shared/services/llm/service.ts`. Both mobile and web import from there.

### `shared/hooks/useSuggestTask.ts`

```ts
const { suggest, suggestion, isLoading, isRateLimited } = useSuggestTask();
// suggestion: SuggestTaskResponse | null
// isRateLimited: true when the last call returned 429
// suggest(title: string): Promise<void>
```

Calls the `suggest-task` edge function with the current title. On success, populates suggestion state. On `null` response or non-rate-limit failure, sets suggestion to null silently. On 429 (`RATE_LIMITED`), exposes a `isRateLimited: boolean` flag so the UI can show a brief "Try again later" message instead of silently resetting.

### UI pattern (mobile + web)

- "Suggest" button next to title field, disabled until title ≥ 3 chars
- Loading: button shows spinner while request is in flight
- On result: suggested values populate their respective form fields with a subtle highlight indicating AI origin
- No separate "accept" step — fields are editable immediately
- On rate limit (429): show brief "Try again later" message near the button
- On other failure: button resets silently, no error shown

### No other client changes

Insights narration and completion note analysis are transparent to the client — the response shape from `analyze-tasks` is identical.

---

## Environment Variables

| Variable | Where | Purpose |
|----------|-------|---------|
| `GROQ_API_KEY` | Supabase edge function secret | Groq API authentication |

**Setup (one-time manual):**
```bash
supabase secrets set GROQ_API_KEY=<value>
```
Also add to `supabase/.env` for local development with `npm run functions:serve`. This is not handled by CI/CD on merge.

---

## Out of Scope

- Natural language task entry (future)
- Granola / meeting notes integration (future)
- Prompt A/B testing / recipe comparison UI (future — recipe system lays the foundation)
- Streaming responses
- Client-side Groq calls
