# Groq AI Layer Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Groq as the LLM provider for AI-narrated insights and on-demand task creation suggestions, built on a reusable recipe system.

**Architecture:** A `runRecipe` runner in `supabase/functions/_shared/llm.ts` executes typed recipe objects (prompt + model config + pre/post-processing). `analyze-tasks` runs `buildInsights()` deterministically then narrates the result via Groq, falling back to the deterministic output on failure. A new `suggest-task` edge function uses Groq to suggest estimate/tags/project based on the user's task history.

**Tech Stack:** Groq API (OpenAI-compatible), `llama-3.3-70b-versatile`, Deno edge functions, React hooks (shared), vitest for client-side tests.

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `supabase/functions/_shared/llm.ts` | Create | `Recipe` type, `runRecipe`, `parseJsonResponse` |
| `supabase/functions/analyze-tasks/recipes.ts` | Create | Narration recipe with buildPrompt + postProcess |
| `supabase/functions/analyze-tasks/index.ts` | Modify | Call `runRecipe` after `buildInsights()`, fallback on failure |
| `supabase/functions/suggest-task/index.ts` | Create | Full suggest-task edge function |
| `supabase/functions/suggest-task/recipes.ts` | Create | Suggestion recipe with buildPrompt + postProcess |
| `supabase/migrations/20260313000001_suggestion_requests.sql` | Create | `suggestion_requests` table + `check_suggestion_rate_limit` RPC |
| `shared/services/llm/service.ts` | Modify | Add `SuggestTaskResponse`, `SuggestTaskResult`, `suggestTask()` |
| `shared/hooks/useSuggestTask.ts` | Create | React hook wrapping `suggestTask()` with loading/rate-limit state |
| `web/components/AddTaskModal.tsx` | Modify | Add `supabase` prop, Suggest button, wire `useSuggestTask` |
| `web/components/TasksPageContent.tsx` | Modify | Create supabase client and pass as prop to `AddTaskModal` |
| `mobile/app/(screens)/add-task.tsx` | Modify | Add Suggest button, wire `useSuggestTask` |
| `tests/unit/shared/services/llm/service.test.ts` | Modify | Tests for `suggestTask()` |
| `tests/unit/shared/hooks/useSuggestTask.test.ts` | Create | Tests for `useSuggestTask` hook |

---

## Chunk 1: Recipe System + Shared Types

### Task 1: `_shared/llm.ts` — Recipe runner

**Files:**
- Create: `supabase/functions/_shared/llm.ts`

- [ ] **Step 1: Create the file**

```typescript
// supabase/functions/_shared/llm.ts

export interface Recipe<TInput, TOutput> {
  model: string;
  modelConfig?: { temperature?: number; maxTokens?: number };
  systemPrompt: string;
  buildPrompt: (input: TInput) => string;
  postProcess: (raw: string) => TOutput;
  preProcess?: (input: TInput) => TInput;
}

/**
 * Attempt direct JSON.parse, then strip markdown fences and retry.
 * Throws SyntaxError if both attempts fail.
 */
export function parseJsonResponse<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const stripped = raw
      .replace(/^```(?:json)?\s*/m, '')
      .replace(/\s*```\s*$/m, '')
      .trim();
    return JSON.parse(stripped) as T;
  }
}

/**
 * Executes a recipe: preProcess → buildPrompt → Groq API (20s timeout) → postProcess.
 * Throws on any failure — callers are responsible for fallback.
 */
export async function runRecipe<TInput, TOutput>(
  recipe: Recipe<TInput, TOutput>,
  input: TInput,
  groqApiKey: string,
): Promise<TOutput> {
  const processed = recipe.preProcess ? recipe.preProcess(input) : input;
  const prompt = recipe.buildPrompt(processed);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  let raw: string;
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: recipe.model,
        temperature: recipe.modelConfig?.temperature ?? 0.4,
        max_tokens: recipe.modelConfig?.maxTokens ?? 1024,
        messages: [
          { role: 'system', content: recipe.systemPrompt },
          { role: 'user', content: prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Groq API error: ${res.status} ${await res.text()}`);
    }

    const data = await res.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    raw = data.choices?.[0]?.message?.content ?? '';
  } finally {
    clearTimeout(timeout);
  }

  return recipe.postProcess(raw);
}
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/_shared/llm.ts
git commit -m "feat: add recipe system foundation (runRecipe, parseJsonResponse)"
```

---

### Task 2: Add `SuggestTaskResponse` and `suggestTask()` to shared service

**Files:**
- Modify: `shared/services/llm/service.ts`
- Test: `tests/unit/shared/services/llm/service.test.ts`

- [ ] **Step 1: Write failing tests first**

Add to `tests/unit/shared/services/llm/service.test.ts`:

```typescript
import {
  analyzeTaskPerformance,
  fetchLatestTaskAnalysis,
  suggestTask,
  type AIAnalysis,
  type SuggestTaskResponse,
} from '@shared/services/llm/service';

// ... existing tests unchanged ...

describe('suggestTask', () => {
  it('returns suggestion on success', async () => {
    const raw: SuggestTaskResponse = {
      estimatedMinutes: 30,
      suggestedTags: ['backend'],
      suggestedProject: 'ScopedIn',
      confidence: 'high',
    };
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: raw, error: null });

    const result = await suggestTask(client, 'Fix login bug');
    expect(result.data).toEqual(raw);
    expect(result.isRateLimited).toBe(false);
    expect(client.functions.invoke).toHaveBeenCalledWith('suggest-task', {
      body: { title: 'Fix login bug' },
    });
  });

  it('returns isRateLimited true on RATE_LIMITED error_type', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Too many requests',
        context: { json: async () => ({ error_type: 'RATE_LIMITED' }) },
      },
    });

    const result = await suggestTask(client, 'Write tests');
    expect(result.data).toBeNull();
    expect(result.isRateLimited).toBe(true);
  });

  it('returns null data on generic error', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: 'Internal error' },
    });

    const result = await suggestTask(client, 'Write tests');
    expect(result.data).toBeNull();
    expect(result.isRateLimited).toBe(false);
    expect(result.errorDetail).toBe('Internal error');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:shared
```
Expected: FAIL — `suggestTask` not exported

- [ ] **Step 3: Add types and function to service.ts**

Append to `shared/services/llm/service.ts`:

```typescript
/** Response from the suggest-task edge function. */
export interface SuggestTaskResponse {
  estimatedMinutes: number;
  /** Names of existing user tags only — validated by postProcess */
  suggestedTags: string[];
  /** Name of an existing user project, or null */
  suggestedProject: string | null;
  confidence: 'low' | 'medium' | 'high';
}

export interface SuggestTaskResult {
  data: SuggestTaskResponse | null;
  isRateLimited: boolean;
  errorDetail?: string;
}

/**
 * Calls the suggest-task edge function.
 * Returns isRateLimited: true when the user has exceeded their hourly limit.
 */
export const suggestTask = async (
  supabase: MinimalSupabaseClient,
  title: string,
): Promise<SuggestTaskResult> => {
  const { data, error } = await supabase.functions.invoke('suggest-task', {
    body: { title },
  });

  if (error) {
    try {
      if (typeof error?.context?.json === 'function') {
        const body = await error.context.json();
        if (body?.error_type === 'RATE_LIMITED') {
          return { data: null, isRateLimited: true };
        }
      }
    } catch {
      // ignore body parse failure
    }
    return { data: null, isRateLimited: false, errorDetail: error.message };
  }

  return { data: data as SuggestTaskResponse, isRateLimited: false };
};
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm run test:shared
```
Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add shared/services/llm/service.ts tests/unit/shared/services/llm/service.test.ts
git commit -m "feat: add SuggestTaskResponse type and suggestTask() to LLM service"
```

---

### Task 3: `useSuggestTask` hook (TDD)

**Files:**
- Create: `shared/hooks/useSuggestTask.ts`
- Test: `tests/unit/shared/hooks/useSuggestTask.test.ts`

- [ ] **Step 1: Write failing tests**

Create `tests/unit/shared/hooks/useSuggestTask.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import { mockSupabaseClient } from '../../../../helpers/mocks';
import type { SuggestTaskResponse } from '@shared/services/llm/service';

const mockSuggestion: SuggestTaskResponse = {
  estimatedMinutes: 30,
  suggestedTags: ['backend'],
  suggestedProject: 'ScopedIn',
  confidence: 'high',
};

describe('useSuggestTask', () => {
  it('starts with false loading and rate-limit state', () => {
    const client = mockSupabaseClient();
    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRateLimited).toBe(false);
  });

  it('sets isLoading true while request is in flight', async () => {
    const client = mockSupabaseClient();
    let resolve!: (v: { data: SuggestTaskResponse; error: null }) => void;
    client.functions.invoke.mockReturnValue(new Promise((r) => { resolve = r; }));

    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    // Start suggest without awaiting — keep it in flight
    const suggestPromise = result.current.suggest('Fix bug');

    // Flush the synchronous setState calls from the start of suggest
    await act(async () => {});

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolve({ data: mockSuggestion, error: null });
      await suggestPromise;
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('calls onSuggestion with result on success', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: mockSuggestion, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).toHaveBeenCalledWith(mockSuggestion);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isRateLimited).toBe(false);
  });

  it('does not call onSuggestion on null response', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({ data: null, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).not.toHaveBeenCalled();
  });

  it('sets isRateLimited true on RATE_LIMITED error', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Too many requests',
        context: { json: async () => ({ error_type: 'RATE_LIMITED' }) },
      },
    });

    const { result } = renderHook(() => useSuggestTask(client, vi.fn()));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(result.current.isRateLimited).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('does not call onSuggestion on generic error', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke.mockResolvedValue({
      data: null,
      error: { message: 'Server error' },
    });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => {
      await result.current.suggest('Fix bug');
    });

    expect(onSuggestion).not.toHaveBeenCalled();
    expect(result.current.isRateLimited).toBe(false);
  });

  it('clears isRateLimited on next suggest call', async () => {
    const client = mockSupabaseClient();
    client.functions.invoke
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'Too many requests',
          context: { json: async () => ({ error_type: 'RATE_LIMITED' }) },
        },
      })
      .mockResolvedValueOnce({ data: mockSuggestion, error: null });
    const onSuggestion = vi.fn();

    const { result } = renderHook(() => useSuggestTask(client, onSuggestion));

    await act(async () => { await result.current.suggest('Fix bug'); });
    expect(result.current.isRateLimited).toBe(true);

    await act(async () => { await result.current.suggest('Fix bug'); });
    expect(result.current.isRateLimited).toBe(false);
    expect(onSuggestion).toHaveBeenCalledWith(mockSuggestion);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm run test:shared
```
Expected: FAIL — `useSuggestTask` not found

- [ ] **Step 3: Implement the hook**

Create `shared/hooks/useSuggestTask.ts`:

```typescript
import { useState, useCallback } from 'react';
import {
  suggestTask,
  type SuggestTaskResponse,
  type MinimalSupabaseClient,
} from '../services/llm/service';

export interface UseSuggestTaskReturn {
  suggest: (title: string) => Promise<void>;
  isLoading: boolean;
  isRateLimited: boolean;
}

export function useSuggestTask(
  supabase: MinimalSupabaseClient,
  onSuggestion: (s: SuggestTaskResponse) => void,
): UseSuggestTaskReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);

  const suggest = useCallback(
    async (title: string) => {
      setIsLoading(true);
      setIsRateLimited(false);
      try {
        const result = await suggestTask(supabase, title);
        if (result.isRateLimited) {
          setIsRateLimited(true);
        } else if (result.data) {
          onSuggestion(result.data);
        }
      } catch {
        // silent — no suggestion available
      } finally {
        setIsLoading(false);
      }
    },
    [supabase, onSuggestion],
  );

  return { suggest, isLoading, isRateLimited };
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm run test:shared
```
Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add shared/hooks/useSuggestTask.ts tests/unit/shared/hooks/useSuggestTask.test.ts
git commit -m "feat: add useSuggestTask hook with rate-limit handling"
```

---

## Chunk 2: Insights Narration

### Task 4: Narration recipe

**Files:**
- Create: `supabase/functions/analyze-tasks/recipes.ts`

The prompt strings are inlined as constants — this avoids top-level `await` and I/O failure modes in the edge function. The `.md` files remain on disk as documentation; keep them in sync with the constants when editing prompts.

- [ ] **Step 1: Create the recipe file**

```typescript
// supabase/functions/analyze-tasks/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';
import type { InsightsOutput } from './insights.ts';
import type { RicherTaskData } from './data.ts';
import type { UserGoal } from './goals.ts';

export interface NarrationInput {
  insights: InsightsOutput;
  data: RicherTaskData;
  activeGoals: UserGoal[];
}

// Inlined from prompts/system.md — update both when editing
const SYSTEM_PROMPT = `# Scoping Coach — System Role

You are a scoping coach for a productivity app. You analyze how users estimate vs actual task time and help them improve.

## Tone
- Encouraging, specific, actionable
- Never condescending
- Use "you" and concrete examples from their data
- Celebrate wins; frame misses as learning moments

## Output
Always return valid JSON with exactly these fields:
- \`summary\`: exactly 2 sentences, max 40 words total. No repetition.
- \`insights\`: array of 2-4 items, each a single sentence. No duplicates.
- \`recommendations\`: array of exactly 1 item — the single most impactful action for this week.

## Constraints
- Base everything on the data provided
- Do not make up numbers or tasks
- Do not repeat the same idea in multiple fields or array items
- If goals are provided, reference them ("You're 3% from your 85% target")
`;

// Inlined from prompts/analysis.md — update both when editing
const ANALYSIS_TEMPLATE = `# Task
Analyze this user's task completion data. Compare expected vs actual times. Identify patterns and give them ONE primary recommendation they can act on this week.

# Context
- **Overall accuracy**: {{overall_accuracy}}% (per-task; over and under both count as error)
- **Accuracy by project**: {{accuracy_by_project}}
- **Accuracy by tag**: {{accuracy_by_tag}}
- **Trend**: {{trend_summary}}
- **Active goals**: {{active_goals}}
- **Recent milestones**: {{recent_milestones}}

# Raw Task Data (last 10 completed)
\`\`\`json
{{task_data_json}}
\`\`\`

# Instructions
1. Reference their goals if set (e.g. "You're 3% from your 85% target")
2. Call out specific wins (e.g. "Project X: 92% — your best")
3. Identify one pattern (e.g. always over on coding, under on meetings)
4. When tasks have completionNotes (e.g. "interruptions", "took longer than expected", "hit a snag"), use them to explain why estimates went off and surface patterns (e.g. "When you noted 'interruptions', tasks ran 40% over — consider blocking focus time")
5. Give exactly ONE primary recommendation for this week
6. Keep insights and recommendations concrete and data-driven
`;

function fillTemplate(template: string, vars: Record<string, string>): string {
  return Object.entries(vars).reduce(
    (t, [k, v]) => t.replaceAll(`{{${k}}}`, v),
    template,
  );
}

export const narrateInsightsRecipe: Recipe<NarrationInput, InsightsOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.4, maxTokens: 1024 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ data, activeGoals }: NarrationInput): string {
    return fillTemplate(ANALYSIS_TEMPLATE, {
      overall_accuracy: String(data.overallAccuracy),
      accuracy_by_project: JSON.stringify(data.accuracyByProject),
      accuracy_by_tag: JSON.stringify(data.accuracyByTag),
      trend_summary: data.trendSummary,
      active_goals: activeGoals.length ? JSON.stringify(activeGoals) : 'None',
      recent_milestones: 'None',
      task_data_json: JSON.stringify(data.taskDataForPrompt),
    });
  },

  postProcess(raw: string): InsightsOutput {
    const parsed = parseJsonResponse<{
      summary?: unknown;
      insights?: unknown;
      recommendations?: unknown;
    }>(raw);

    if (
      typeof parsed.summary !== 'string' ||
      !Array.isArray(parsed.insights) ||
      !Array.isArray(parsed.recommendations)
    ) {
      throw new Error('Invalid narration response shape');
    }

    // has_patterns is patched in index.ts after runRecipe returns —
    // it's a data flag, not prose, so the LLM doesn't emit it.
    return {
      summary: parsed.summary,
      insights: parsed.insights as string[],
      recommendations: parsed.recommendations as string[],
      has_patterns: false, // overwritten in index.ts
    };
  },
};

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/analyze-tasks/recipes.ts
git commit -m "feat: add narration recipe for analyze-tasks"
```

---

### Task 5: Wire narration into `analyze-tasks/index.ts`

**Files:**
- Modify: `supabase/functions/analyze-tasks/index.ts`

Read the file first, then make three targeted changes.

- [ ] **Step 1: Read the file to orient yourself**

Open `supabase/functions/analyze-tasks/index.ts`. Locate:
- Line 9: `import { buildInsights } from './insights.ts';` — add imports here
- Line 329: `const analysis = buildInsights({...})` — narration wraps this

- [ ] **Step 2: Add imports**

After the existing imports at the top of `index.ts`, add:

```typescript
import { runRecipe } from '../_shared/llm.ts';
import { narrateInsightsRecipe, type NarrationInput } from './recipes.ts';
```

- [ ] **Step 3: Replace the `buildInsights` call**

Find this block (around line 329):

```typescript
const analysis = buildInsights({
  data: richerData,
  activeGoals,
});
```

Replace with:

```typescript
const deterministicInsights = buildInsights({
  data: richerData,
  activeGoals,
});

const groqApiKey = Deno.env.get('GROQ_API_KEY') ?? '';

let analysis = deterministicInsights;
if (groqApiKey) {
  try {
    const narrationInput: NarrationInput = {
      insights: deterministicInsights,
      data: richerData,
      activeGoals,
    };
    const narrated = await runRecipe(narrateInsightsRecipe, narrationInput, groqApiKey);
    // Re-attach has_patterns — it's a data flag, not prose
    narrated.has_patterns = deterministicInsights.has_patterns;
    analysis = narrated;
  } catch (err) {
    console.warn('[analyze-tasks] Groq narration failed, using deterministic fallback:', err);
  }
} else {
  console.warn('[analyze-tasks] GROQ_API_KEY not set — using deterministic fallback');
}
```

- [ ] **Step 4: Set the secret for local development**

Add to `supabase/.env`:
```
GROQ_API_KEY=<your-groq-api-key>
```

Get an API key from console.groq.com (free tier available).

Set on remote (one-time):
```bash
supabase secrets set GROQ_API_KEY=<your-groq-api-key>
```

- [ ] **Step 5: Test locally**

```bash
npm run functions:serve
```

In another terminal:
```bash
curl -X POST http://localhost:54321/functions/v1/analyze-tasks \
  -H "Authorization: Bearer <your-supabase-anon-key>" \
  -H "Content-Type: application/json"
```

Expected: response with `summary`, `insights`, `recommendations` fields. Check logs for `[analyze-tasks] Groq narration failed` — if absent, Groq succeeded.

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/analyze-tasks/index.ts
git commit -m "feat: narrate analyze-tasks insights via Groq with deterministic fallback"
```

> `supabase/.env` is gitignored — do not stage it.

---

## Chunk 3: suggest-task Edge Function

### Task 6: Migration — `suggestion_requests` table + rate-limit RPC

**Files:**
- Create: `supabase/migrations/20260313000001_suggestion_requests.sql`

- [ ] **Step 1: Create the migration file**

```sql
-- supabase/migrations/20260313000001_suggestion_requests.sql

-- Rate-limit tracking for suggest-task edge function
create table suggestion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index idx_suggestion_requests_user_created
  on suggestion_requests(user_id, created_at desc);

-- RLS: SELECT for the authenticated user; INSERT is via RPC only (no direct insert policy)
alter table suggestion_requests enable row level security;

create policy "users can view own suggestion requests"
  on suggestion_requests
  for select
  using ((select auth.uid()) = user_id);

-- Atomic check-and-insert to prevent race conditions.
-- Uses auth.uid() internally — p_tier is the only caller-supplied parameter.
create or replace function check_suggestion_rate_limit(
  p_tier text,
  p_limit int default 20
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_count int;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Pro tier: unlimited suggestions
  if p_tier = 'pro' then
    insert into suggestion_requests(user_id) values (v_user_id);
    return jsonb_build_object('allowed', true);
  end if;

  -- Free tier: count requests in the last hour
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

- [ ] **Step 2: Apply locally**

```bash
supabase db reset
```

Expected: migration applies cleanly, no errors.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260313000001_suggestion_requests.sql
git commit -m "feat: add suggestion_requests table and check_suggestion_rate_limit RPC"
```

---

### Task 7: Suggestion recipe

**Files:**
- Create: `supabase/functions/suggest-task/recipes.ts`

- [ ] **Step 1: Create the recipe file**

```typescript
// supabase/functions/suggest-task/recipes.ts

import type { Recipe } from '../_shared/llm.ts';
import { parseJsonResponse } from '../_shared/llm.ts';

export interface TaskHistoryItem {
  title: string;
  project: string;
  tags: string[];
  estimatedMinutes: number;
  actualMinutes: number | null;
}

export interface SuggestionInput {
  title: string;
  taskHistory: TaskHistoryItem[];
  availableTags: string[];
  availableProjects: string[];
}

export interface SuggestionOutput {
  estimatedMinutes: number;
  suggestedTags: string[];
  suggestedProject: string | null;
  confidence: 'low' | 'medium' | 'high';
}

const SYSTEM_PROMPT = `You are a task estimation assistant for a productivity app.
Given a user's task history and a new task title, suggest an estimate and categorization.
Always return valid JSON matching the required schema.`;

export const suggestTaskRecipe: Recipe<SuggestionInput, SuggestionOutput> = {
  model: 'llama-3.3-70b-versatile',
  modelConfig: { temperature: 0.3, maxTokens: 256 },
  systemPrompt: SYSTEM_PROMPT,

  buildPrompt({ title, taskHistory, availableTags, availableProjects }: SuggestionInput): string {
    const historyLines = taskHistory.slice(0, 20).map((t) => {
      const actual = t.actualMinutes != null ? `actual: ${t.actualMinutes}min` : 'no actual';
      const tags = t.tags.length ? t.tags.join(', ') : 'untagged';
      return `- "${t.title}" | project: ${t.project} | tags: ${tags} | estimated: ${t.estimatedMinutes}min | ${actual}`;
    });

    return [
      `New task: "${title}"`,
      '',
      'User task history (most recent first):',
      ...historyLines,
      '',
      `Available tags: ${availableTags.length ? availableTags.join(', ') : 'none'}`,
      `Available projects: ${availableProjects.length ? availableProjects.join(', ') : 'none'}`,
      '',
      'Return JSON with exactly these fields:',
      '- estimatedMinutes: integer (1-480)',
      '- suggestedTags: array of tag names from the available tags list only',
      '- suggestedProject: project name from the available projects list, or null',
      '- confidence: "low", "medium", or "high"',
    ].join('\n');
  },

  postProcess(raw: string): SuggestionOutput {
    const parsed = parseJsonResponse<{
      estimatedMinutes?: unknown;
      suggestedTags?: unknown;
      suggestedProject?: unknown;
      confidence?: unknown;
    }>(raw);

    if (
      typeof parsed.estimatedMinutes !== 'number' ||
      !Array.isArray(parsed.suggestedTags) ||
      !['low', 'medium', 'high'].includes(parsed.confidence as string)
    ) {
      throw new Error('Invalid suggestion response shape');
    }

    // Clamp estimatedMinutes: < 1 → 1, > 480 → 480
    const estimatedMinutes = Math.min(480, Math.max(1, Math.round(parsed.estimatedMinutes)));

    return {
      estimatedMinutes,
      suggestedTags: (parsed.suggestedTags as unknown[]).filter(
        (t): t is string => typeof t === 'string',
      ),
      suggestedProject:
        typeof parsed.suggestedProject === 'string' ? parsed.suggestedProject : null,
      confidence: parsed.confidence as 'low' | 'medium' | 'high',
    };
  },
};
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/suggest-task/recipes.ts
git commit -m "feat: add suggestion recipe for suggest-task edge function"
```

---

### Task 8: `suggest-task` edge function

**Files:**
- Create: `supabase/functions/suggest-task/index.ts`

- [ ] **Step 1: Create the edge function**

```typescript
// supabase/functions/suggest-task/index.ts

import { createClient } from 'npm:@supabase/supabase-js@2';
import { getCorsHeaders } from '../_shared/cors.ts';
import { runRecipe } from '../_shared/llm.ts';
import { suggestTaskRecipe, type TaskHistoryItem } from './recipes.ts';

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  console.log('[suggest-task] Function invoked');

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Parse request body
    let title = '';
    try {
      const body = await req.json();
      title = typeof body?.title === 'string' ? body.title.trim() : '';
    } catch {
      // ignore
    }

    if (!title || title.length < 3) {
      return new Response(
        JSON.stringify({ error: 'title must be at least 3 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Check GROQ_API_KEY before consuming rate limit quota
    const groqApiKey = Deno.env.get('GROQ_API_KEY') ?? '';
    if (!groqApiKey) {
      console.warn('[suggest-task] GROQ_API_KEY not set');
      return new Response(
        JSON.stringify(null),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Fetch user tier
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('tier')
      .eq('id', user.id)
      .maybeSingle();
    const tier = profile?.tier ?? 'free';

    // Atomic rate limit check + insert
    const { data: limitData, error: limitError } = await supabase.rpc(
      'check_suggestion_rate_limit',
      { p_tier: tier },
    );

    if (limitError) {
      console.error('[suggest-task] Rate limit RPC error:', limitError.message);
      return new Response(
        JSON.stringify({ error: 'Service unavailable' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    if (!(limitData as { allowed: boolean })?.allowed) {
      return new Response(
        JSON.stringify({ error_type: 'RATE_LIMITED', error: 'Too many suggestions. Try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Fetch last 30 completed tasks
    const { data: completedTasks } = await supabase
      .from('tasks')
      .select(`
        name,
        estimated_minutes,
        actual_seconds,
        project:projects(name),
        task_tags(tags(name))
      `)
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(30);

    const taskHistory: TaskHistoryItem[] = (completedTasks ?? []).map((t: any) => ({
      title: t.name,
      project: t.project?.name ?? 'No project',
      tags: (t.task_tags ?? [])
        .map((tt: any) => tt.tags?.name)
        .filter(Boolean),
      estimatedMinutes: t.estimated_minutes ?? 0,
      actualMinutes: t.actual_seconds != null ? Math.round(t.actual_seconds / 60) : null,
    }));

    // Fetch available tags and projects
    const [{ data: allTags }, { data: allProjects }] = await Promise.all([
      supabase.from('tags').select('name').eq('user_id', user.id),
      supabase.from('projects').select('name').eq('user_id', user.id),
    ]);

    const availableTags = (allTags ?? []).map((t: any) => t.name as string);
    const availableProjects = (allProjects ?? []).map((p: any) => p.name as string);

    let suggestion;
    try {
      suggestion = await runRecipe(
        suggestTaskRecipe,
        { title, taskHistory, availableTags, availableProjects },
        groqApiKey,
      );
    } catch (err) {
      console.error('[suggest-task] Groq call failed:', err);
      return new Response(
        JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Suggestion service unavailable' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Validate tag/project names against available lists
    suggestion.suggestedTags = suggestion.suggestedTags.filter((t) => availableTags.includes(t));
    if (suggestion.suggestedProject && !availableProjects.includes(suggestion.suggestedProject)) {
      suggestion.suggestedProject = null;
    }

    return new Response(
      JSON.stringify(suggestion),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('[suggest-task] Uncaught error:', errMsg);
    return new Response(
      JSON.stringify({ error_type: 'SERVICE_UNAVAILABLE', error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
```

- [ ] **Step 2: Test locally**

```bash
npm run functions:serve
```

```bash
curl -X POST http://localhost:54321/functions/v1/suggest-task \
  -H "Authorization: Bearer <your-user-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"title": "Fix the login bug"}'
```

Expected: `{ estimatedMinutes: N, suggestedTags: [...], suggestedProject: "..." | null, confidence: "..." }`

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/suggest-task/
git commit -m "feat: add suggest-task edge function with rate limiting"
```

---

## Chunk 4: Client Integration

### Task 9: Mobile — wire `useSuggestTask` into add-task screen

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx`

Read the full file before editing. The form has `title`, `selectedTagIds`, `projectId`, `expectedHours`, `expectedMins`, `expectedSecs` state.

- [ ] **Step 1: Read the file**

Open `mobile/app/(screens)/add-task.tsx`. Confirm the existing imports and locate the title `TextInput` block.

- [ ] **Step 2: Add imports and hooks**

```typescript
import { supabase } from '@/lib/supabase';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
```

Inside `AddTaskScreen`, add:
```typescript
const { projects } = useProjects();
const { tags } = useTags();

const handleSuggestion = useCallback(
  (s: SuggestTaskResponse) => {
    const hours = Math.floor(s.estimatedMinutes / 60);
    const mins = s.estimatedMinutes % 60;
    setExpectedHours(String(hours));
    setExpectedMins(String(mins));
    setExpectedSecs('0');

    if (s.suggestedProject) {
      const match = (projects ?? []).find((p) => p.name === s.suggestedProject);
      if (match) setProjectId(match.id);
    }

    if (s.suggestedTags.length) {
      const matchIds = (tags ?? [])
        .filter((t) => s.suggestedTags.includes(t.name))
        .map((t) => t.id);
      setSelectedTagIds(matchIds);
    }
  },
  [tags, projects],
);

const { suggest, isLoading: isSuggesting, isRateLimited } = useSuggestTask(supabase, handleSuggestion);
```

`supabase` here is the singleton client from `@/lib/supabase` — it's a stable reference and safe to pass to the hook.

Import `SuggestTaskResponse` from `@shared/services/llm/service` for the `handleSuggestion` param type. Also import `useCallback` from `react`.

- [ ] **Step 3: Add Suggest button after the title TextInput**

Find the title `TextInput` in the JSX. After it, add:
```tsx
{title.trim().length >= 3 && (
  <Pressable
    onPress={() => suggest(title.trim())}
    disabled={isSuggesting}
    style={({ pressed }) => ({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      marginTop: 4,
      opacity: pressed || isSuggesting ? 0.6 : 1,
    })}>
    {isSuggesting ? (
      <ActivityIndicator size="small" color={Colors.primary} />
    ) : (
      <Ionicons name="sparkles-outline" size={14} color={Colors.primary} />
    )}
    <Text style={{ color: Colors.primary, fontSize: 13 }}>
      {isSuggesting ? 'Suggesting...' : 'Suggest'}
    </Text>
  </Pressable>
)}
{isRateLimited && (
  <Text style={{ color: Colors.textSecondary, fontSize: 12, marginTop: 2 }}>
    Too many suggestions. Try again later.
  </Text>
)}
```

Import `ActivityIndicator` from `react-native` if not already imported.

- [ ] **Step 4: Test on device/simulator**

```bash
npm run mobile:android
```

Navigate to Add Task. Type a title ≥ 3 characters. Tap "Suggest". Verify form fields populate.

- [ ] **Step 5: Commit**

```bash
git add mobile/app/(screens)/add-task.tsx
git commit -m "feat(mobile): add Suggest button to add-task screen"
```

---

### Task 10: Web — wire `useSuggestTask` into `AddTaskModal`

**Files:**
- Modify: `web/components/AddTaskModal.tsx`

Read both files before editing. `AddTaskModal` already receives `tags` and `projects` as props — no additional hooks needed. Add `supabase` as a new prop so the parent injects it rather than the component creating it internally.

- [ ] **Step 1: Read both files**

Open:
- `web/components/AddTaskModal.tsx` — confirm `tags`, `projects` props and name input location
- `web/components/TasksPageContent.tsx` — find where `<AddTaskModal` is rendered

- [ ] **Step 2: Add `supabase` prop to `AddTaskModal`**

In `AddTaskModal.tsx`, add imports (do NOT add `createClient` — supabase is injected as a prop):

```typescript
import { useCallback } from 'react';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { SuggestTaskResponse, MinimalSupabaseClient } from '@shared/services/llm/service';
```

Add `supabase` to `AddTaskModalProps`:
```typescript
interface AddTaskModalProps {
  supabase: MinimalSupabaseClient;
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds: string[]) => void;
  tags: Tag[];
  projects: Project[];
}
```

Destructure it in the component signature:
```typescript
export function AddTaskModal({ supabase, isOpen, onClose, onAdd, tags: initialTags, projects }: AddTaskModalProps) {
```

- [ ] **Step 3: Wire `useSuggestTask` with a callback**

Inside `AddTaskModal`, add the suggestion callback and hook:

```typescript
const handleSuggestion = useCallback(
  (s: SuggestTaskResponse) => {
    const hours = Math.floor(s.estimatedMinutes / 60);
    const mins = s.estimatedMinutes % 60;
    setHoursStr(String(hours));
    setMinutesStr(String(mins));
    setSecondsStr('0');

    if (s.suggestedProject) {
      const match = projects.find((p) => p.name === s.suggestedProject);
      if (match) setProjectId(match.id);
    }

    if (s.suggestedTags.length) {
      const matchIds = new Set(
        tags.filter((t) => s.suggestedTags.includes(t.name)).map((t) => t.id),
      );
      setSelectedTagIds(matchIds);
    }
  },
  [tags, projects],
);

const { suggest, isLoading: isSuggesting, isRateLimited } = useSuggestTask(supabase, handleSuggestion);
```

Place this after the state declarations.

- [ ] **Step 4: Add Suggest button next to the name input**

Find the name `<input>` element. Add a button after it:

```tsx
<div className="mt-1 flex items-center gap-2">
  {name.trim().length >= 3 && (
    <button
      type="button"
      onClick={() => suggest(name.trim())}
      disabled={isSuggesting}
      className="flex items-center gap-1 text-sm text-primary transition hover:opacity-80 disabled:opacity-50">
      {isSuggesting ? (
        <span className="animate-spin">⟳</span>
      ) : (
        <span>✦</span>
      )}
      {isSuggesting ? 'Suggesting...' : 'Suggest'}
    </button>
  )}
  {isRateLimited && (
    <span className="text-xs text-text-secondary">Too many suggestions. Try again later.</span>
  )}
</div>
```

- [ ] **Step 5: Update `TasksPageContent` to pass supabase**

In `web/components/TasksPageContent.tsx`, add:

```typescript
import { useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';
```

Inside `TasksPageContent`, before the `return`:
```typescript
const supabase = useMemo(() => createClient(), []);
```

Find the `<AddTaskModal` JSX and add the `supabase` prop:
```tsx
<AddTaskModal
  supabase={supabase}
  key={addModalKey}
  // ... existing props unchanged
/>
```

- [ ] **Step 6: Test in browser**

```bash
npm run web:dev
```

Open Add Task modal. Type a title ≥ 3 characters. Click "Suggest". Verify form populates.

- [ ] **Step 7: Commit**

```bash
git add web/components/AddTaskModal.tsx web/components/TasksPageContent.tsx
git commit -m "feat(web): add Suggest button to AddTaskModal"
```

---

## Final Steps

- [ ] **Regenerate Supabase types**

```bash
npm run generate-types
```

Verify `shared/types/supabase.ts` includes `suggestion_requests` table.

```bash
git add shared/types/supabase.ts
git commit -m "chore: regenerate Supabase types after suggestion_requests migration"
```

- [ ] **Run full test suite**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Run typecheck**

```bash
npm run web:typecheck && npm run mobile:typecheck
```

Expected: no errors.
