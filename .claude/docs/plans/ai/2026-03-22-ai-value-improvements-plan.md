# AI Value Improvements — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move AI from a passive analytics report into an active assistant that helps users at the exact moments they make decisions.

**Architecture:** Four independent phases. Each ships value on its own. Phase 1 is a simplification (remove friction); Phases 2–4 add new capabilities using existing data. The AI Daily Planner is a separate plan.

**Tech Stack:** React Native / Expo (mobile), Next.js 16 (web), Supabase Edge Functions (Deno/Groq), React Query, shared hooks/utils.

---

## Clarification: What's Actually Gated

Before implementing, note that the explore pass found a discrepancy:

- **AI Insights card** (summary, insights, recommendations) — **NOT tier-gated on mobile**. Visible to all users with ≥5 completed tasks.
- **Advanced Analytics component** (per-project accuracy, tag patterns, time distribution) — **IS tier-gated** (`canAdvancedAnalytics`), Pro only on mobile (and web).

The "mobile tier gate" you mentioned likely refers to Advanced Analytics. Phase 1 below opens it to free users and removes the credit system. Adjust if you want to keep Advanced Analytics as a Pro differentiator.

---

## Phase 1: Remove Credits, Staleness-Based Regen, Open Advanced Analytics

**Goal:** Eliminate credit friction. Replace "regen after 3 tasks" with "regen if analysis is > 24h old." Open Advanced Analytics to free users. Clean up credit UI.

```
Before:
  User opens Insights → credits checked → regen if 3 new tasks → credit decremented

After:
  User opens Insights → regen if analysis > 24h old → save (no credit tracking)
```

### Files

- **Modify:** `supabase/functions/analyze-tasks/index.ts` — remove credit logic, add staleness check
- **Modify:** `shared/services/llm/service.ts` — remove `credits_remaining`, `credits_reset_at` from `AIAnalysis`
- **Modify:** `shared/utils/tierGating.ts` — set `canAdvancedAnalytics: true` for free tier
- **Modify:** `web/hooks/useAiInsights.ts` — remove credit tracking from query/mutation state
- **Modify:** `web/components/AiInsightsCard.tsx` — remove credits UI
- **Modify:** `mobile/app/(tabs)/analytics.tsx` — remove `canAdvancedAnalytics` gate (or keep and accept Advanced Analytics stays Pro)

---

### Task 1.1: Update `analyze-tasks` edge function — remove credits, add staleness

**Files:**
- Modify: `supabase/functions/analyze-tasks/index.ts`

- [ ] **Step 1: Replace the credits block with a staleness check**

Find the block starting at ~line 199 (`// Fetch credits (with reset logic)`) through ~line 308 (`// Backend guard: never allow regen`). Replace the entire credits fetch + regen decision with:

```typescript
// Staleness-based regen: regen if >24h old or forced
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

// Fetch latest cached analysis
const { data: latest } = await supabase
  .from("task_analyses")
  .select("id, analysis, completed_count, created_at")
  .eq("user_id", user.id)
  .order("created_at", { ascending: false })
  .limit(1)
  .maybeSingle();

const ageMs = latest?.created_at
  ? Date.now() - new Date(latest.created_at).getTime()
  : Infinity;
const isStale = ageMs > STALE_AFTER_MS;
const shouldRegen = forceRegen || !latest || isStale;

if (!shouldRegen) {
  // Serve cached analysis
  return new Response(
    JSON.stringify(latest!.analysis),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}
```

- [ ] **Step 2: Replace `consume_ai_credit_and_save` RPC with a plain INSERT**

Find the RPC call to `consume_ai_credit_and_save` (~line 392). Replace with a direct insert:

```typescript
const { error: saveError } = await supabase
  .from("task_analyses")
  .insert({
    user_id: user.id,
    analysis: analysisPayload,
    completed_count: completedCount,
    goals_snapshot: goalsSnapshot ?? null,
    milestones_hit: milestonesHit ?? null,
  });

if (saveError) {
  console.error("[analyze-tasks] Failed to save analysis:", saveError.message);
  // Return the analysis anyway — don't fail the user because of a save error
  return new Response(
    JSON.stringify(analysisPayload),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}
```

- [ ] **Step 3: Update success response — remove credits fields**

Find the final success response (~line 506). Strip `credits_remaining` and `credits_reset_at` from the payload. Return just `analysisPayload`.

- [ ] **Step 4: Remove dead code**

Delete these now-unused items from `index.ts`:
- `CREDITS_PER_WEEK` constant
- `RefreshCreditsResult` type
- `ConsumeCreditsResult` type
- `creditsPayload()` function
- All imports for `refresh_ai_credits_if_expired` / `consume_ai_credit_and_save`

- [ ] **Step 5: Verify locally**

```bash
npm run functions:serve
# In another terminal, call with valid session token
curl -X POST http://localhost:54321/functions/v1/analyze-tasks \
  -H "Authorization: Bearer <session_token>" \
  -H "Content-Type: application/json" \
  -d '{"force_regen": false}'
# Should return 200 with analysis JSON (no credits fields)
```

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/analyze-tasks/index.ts
git commit -m "feat(ai): replace credit-based regen with 24h staleness check"
```

---

### Task 1.2: Update `AIAnalysis` shared type — remove credits fields

**Files:**
- Modify: `shared/services/llm/service.ts`

- [ ] **Step 1: Remove credits fields from `AIAnalysis`**

In `service.ts`, find the `AIAnalysis` interface. Remove `credits_remaining` and `credits_reset_at`:

```typescript
export interface AIAnalysis {
  summary: string;
  insights: string[];
  recommendations: string[];
  has_patterns?: boolean;
}
```

- [ ] **Step 2: Remove credits from `normalizeAnalysis`**

Find `normalizeAnalysis`. Remove any credit-related normalization. Function should just ensure `insights` and `recommendations` are arrays and `summary` is a string.

- [ ] **Step 3: Remove `OUT_OF_CREDITS` error code**

From `AIAnalysisErrorCode` union, remove `'OUT_OF_CREDITS'`. From `AI_ANALYSIS_ERROR_MESSAGES`, remove its entry.

- [ ] **Step 4: Run type check**

```bash
npm run web:typecheck && npm run mobile:typecheck
# Expected: no errors
```

- [ ] **Step 5: Commit**

```bash
git add shared/services/llm/service.ts
git commit -m "feat(ai): remove credit fields from AIAnalysis type"
```

---

### Task 1.3: Simplify `useAiInsights` web hook

**Files:**
- Modify: `web/hooks/useAiInsights.ts`

- [ ] **Step 1: Remove credit state**

Remove any `creditsRemaining`, `creditsResetAt`, `isOutOfCredits` state. The hook return type should not include credits.

- [ ] **Step 2: Simplify query key**

Change `queryKey: ['ai-analysis']` (remove the task count dependency — the edge function handles staleness now):

```typescript
const { data: analysis, isLoading, isError, refetch } = useQuery({
  queryKey: ['ai-analysis'],
  queryFn: () => analyzeTaskPerformance(supabase),
  staleTime: 24 * 60 * 60 * 1000, // match edge function — don't refetch within 24h
  retry: false,
});
```

- [ ] **Step 3: Simplify the regen mutation**

Remove the credit restoration logic from `onError`. Just restore last analysis on failure:

```typescript
const regen = useMutation({
  mutationFn: () => analyzeTaskPerformance(supabase, undefined, true),
  onSuccess: (data) => queryClient.setQueryData(['ai-analysis'], data),
  onError: async () => {
    const fallback = await fetchLatestTaskAnalysis(supabase).catch(() => null);
    if (fallback) queryClient.setQueryData(['ai-analysis'], fallback);
  },
});
```

- [ ] **Step 4: Run type check + tests**

```bash
npm run web:typecheck
npm run test:web
# Expected: no errors, no test failures
```

- [ ] **Step 5: Commit**

```bash
git add web/hooks/useAiInsights.ts
git commit -m "feat(ai): simplify useAiInsights — remove credit tracking"
```

---

### Task 1.4: Remove credits UI from web

**Files:**
- Modify: `web/components/AiInsightsCard.tsx`

- [ ] **Step 1: Remove credits display**

Find and remove any JSX rendering `creditsRemaining`, "X credits left", `credits_reset_at` date formatting. The card should show: summary, insights list, recommendations list, and a "Refresh" button (no credit cost displayed).

- [ ] **Step 2: Keep the Refresh button — just remove the credit cost framing**

Change button label from anything credit-related to "Refresh insights" with no credit counter next to it.

- [ ] **Step 3: Run web dev server and visually verify**

```bash
npm run web:dev
# Navigate to /analytics, check insights card — no credits shown, Refresh button present
```

- [ ] **Step 4: Commit**

```bash
git add web/components/AiInsightsCard.tsx
git commit -m "feat(ai): remove credits UI from insights card"
```

---

### Task 1.5: Open Advanced Analytics to free users on mobile

**Files:**
- Modify: `shared/utils/tierGating.ts`
- Modify: `mobile/app/(tabs)/analytics.tsx`

> **Decision point:** If you want to keep Advanced Analytics as a Pro differentiator, skip this task. The rest of Phase 1 still applies. Only do this if you want free users to see per-project accuracy, tag patterns, and time distribution on mobile.

- [ ] **Step 1: Update tier limits**

In `shared/utils/tierGating.ts`, set `canAdvancedAnalytics: true` for free tier:

```typescript
free: {
  maxActiveGoals: 1,
  canExport: false,
  advancedRecurrence: false,
  canAdvancedAnalytics: true,  // was false
  canFocusMode: false,
},
```

- [ ] **Step 2: Remove the gate from mobile analytics**

In `mobile/app/(tabs)/analytics.tsx`, find lines ~206–222. Replace the conditional with just:

```tsx
<AdvancedAnalytics tasks={completedTasks} />
```

Remove the `canAdvancedAnalytics` variable and the upsell card. Also remove the `canAdvancedAnalytics` variable declaration at line 85.

- [ ] **Step 3: Run mobile type check**

```bash
npm run mobile:typecheck
# Expected: no errors
```

- [ ] **Step 4: Commit**

```bash
git add shared/utils/tierGating.ts mobile/app/(tabs)/analytics.tsx
git commit -m "feat(ai): open Advanced Analytics to free users on mobile"
```

---

## Phase 2: Elevated Smart Estimates

**Goal:** Auto-trigger the existing `suggest-task` on title entry (1.5s debounce) instead of requiring a manual button tap. Show a confidence indicator. Make the suggestion feel native to the creation flow, not a side feature.

The edge function already exists and works. This is pure UX improvement.

```
Before:
  User types title → manually taps "Suggest" button → sees estimate

After:
  User types title (pauses 1.5s) → AI quietly fills estimate/tags/project
  Indicator: subtle "AI suggested · low/medium/high confidence"
```

### Files

- **Modify:** `shared/hooks/useSuggestTask.ts` — add debounced auto-suggest trigger
- **Modify:** `web/components/AddTaskModal.tsx` — wire auto-suggest, show confidence badge
- **Modify:** `mobile/app/(screens)/add-task.tsx` — wire auto-suggest, show confidence badge

---

### Task 2.1: Add debounce to `useSuggestTask`

**Files:**
- Modify: `shared/hooks/useSuggestTask.ts`

- [ ] **Step 1: Write test for debounced behavior**

Create `tests/unit/shared/hooks/useSuggestTask.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';

describe('useSuggestTask debounce', () => {
  it('does not call suggest immediately on title change', async () => {
    const onSuggestion = vi.fn();
    const mockSuggest = vi.fn().mockResolvedValue({ data: null, isRateLimited: false });
    // ... mock supabase and suggestTask
    // verify suggest is NOT called within 1.4s of title change
  });

  it('calls suggest after 1.5s of no changes', async () => {
    // verify suggest IS called after 1.5s
  });

  it('resets debounce timer on each title change', async () => {
    // type "a", 0.5s later type "ab" — suggest should fire 1.5s after "ab", not "a"
  });
});
```

- [ ] **Step 2: Run test to confirm failure**

```bash
npm run test:shared -- tests/unit/shared/hooks/useSuggestTask.test.ts
# Expected: test fails (debounce not yet implemented)
```

- [ ] **Step 3: Add `suggestOnTitle` to the hook**

Update `shared/hooks/useSuggestTask.ts`:

```typescript
import { useState, useCallback, useRef } from 'react';
import { suggestTask, type SuggestTaskResponse, type MinimalSupabaseClient } from '@shared/services/llm/service';

export interface UseSuggestTaskReturn {
  suggest: (title: string) => Promise<void>;
  suggestOnTitle: (title: string) => void; // debounced auto-trigger
  isLoading: boolean;
  isRateLimited: boolean;
  lastConfidence: 'low' | 'medium' | 'high' | null;
}

export function useSuggestTask(
  supabase: MinimalSupabaseClient,
  onSuggestion: (s: SuggestTaskResponse) => void,
): UseSuggestTaskReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [lastConfidence, setLastConfidence] = useState<'low' | 'medium' | 'high' | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggest = useCallback(
    async (title: string) => {
      setIsLoading(true);
      setIsRateLimited(false);
      try {
        const result = await suggestTask(supabase, title);
        if (result.isRateLimited) {
          setIsRateLimited(true);
        } else if (result.data) {
          setLastConfidence(result.data.confidence ?? null);
          onSuggestion(result.data);
        }
      } catch {
        // silent
      } finally {
        setIsLoading(false);
      }
    },
    [supabase, onSuggestion],
  );

  const suggestOnTitle = useCallback(
    (title: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (title.trim().length < 3) return;
      debounceRef.current = setTimeout(() => {
        suggest(title.trim());
      }, 1500);
    },
    [suggest],
  );

  return { suggest, suggestOnTitle, isLoading, isRateLimited, lastConfidence };
}
```

- [ ] **Step 4: Run tests**

```bash
npm run test:shared -- tests/unit/shared/hooks/useSuggestTask.test.ts
# Expected: PASS
```

- [ ] **Step 5: Commit**

```bash
git add shared/hooks/useSuggestTask.ts tests/unit/shared/hooks/useSuggestTask.test.ts
git commit -m "feat(ai): add debounced auto-suggest to useSuggestTask"
```

---

### Task 2.2: Wire auto-suggest into web AddTaskModal

**Files:**
- Modify: `web/components/AddTaskModal.tsx`

- [ ] **Step 1: Call `suggestOnTitle` on title field change**

Find the title input `onChange` handler. After updating form state, call `suggestOnTitle(value)`:

```typescript
const { suggest, suggestOnTitle, isLoading: suggestLoading, lastConfidence } = useSuggestTask(supabase, handleSuggestion);

// In the title onChange handler:
onChange={(e) => {
  field.onChange(e);
  suggestOnTitle(e.target.value);
}}
```

- [ ] **Step 2: Show confidence badge when a suggestion is applied**

Below the estimate fields, add a small indicator when `lastConfidence` is non-null and `suggestLoading` is false:

```tsx
{lastConfidence && !suggestLoading && (
  <p className="text-xs text-muted-foreground mt-1">
    AI suggested · {lastConfidence} confidence
  </p>
)}
{suggestLoading && (
  <p className="text-xs text-muted-foreground mt-1 animate-pulse">
    AI suggesting…
  </p>
)}
```

- [ ] **Step 3: Remove or keep the manual "Suggest" button**

If the manual button exists, keep it for users who want to re-trigger on demand. Update its label to "Re-suggest" when `lastConfidence` is set.

- [ ] **Step 4: Verify visually**

```bash
npm run web:dev
# Open add task modal, type a title with 3+ chars, wait 1.5s
# Expected: estimate/tags/project auto-fill, confidence badge appears
```

- [ ] **Step 5: Commit**

```bash
git add web/components/AddTaskModal.tsx
git commit -m "feat(ai): auto-suggest estimate/tags on title entry in web task modal"
```

---

### Task 2.3: Wire auto-suggest into mobile add-task screen

**Files:**
- Modify: `mobile/app/(screens)/add-task.tsx`

- [ ] **Step 1: Add `suggestOnTitle` to the existing `useSuggestTask` call**

Find where `useSuggestTask` is used in `add-task.tsx` (~line 138). Destructure `suggestOnTitle` and `lastConfidence`.

- [ ] **Step 2: Call `suggestOnTitle` on title TextInput change**

Find the title `TextInput`. Add to `onChangeText`:

```tsx
onChangeText={(val) => {
  setTitleValue(val);
  suggestOnTitle(val);
}}
```

- [ ] **Step 3: Show confidence indicator below estimate fields**

```tsx
{lastConfidence && !isLoading && (
  <Text style={styles.suggestionHint}>
    AI suggested · {lastConfidence} confidence
  </Text>
)}
```

Add style:
```typescript
suggestionHint: {
  fontSize: 11,
  color: Colors.textMuted,
  marginTop: 4,
},
```

- [ ] **Step 4: Verify on device/simulator**

```bash
npm run mobile:start
# Add a task, type a title, wait 1.5s
# Expected: estimate/tags/project auto-fill
```

- [ ] **Step 5: Commit**

```bash
git add mobile/app/(screens)/add-task.tsx
git commit -m "feat(ai): auto-suggest estimate/tags on title entry in mobile add-task"
```

---

## Phase 3: Post-Completion Micro-Feedback

**Goal:** Remove the "How did it go?" popup (unused data) and replace it with a single-sentence AI-powered toast that compares estimate vs actual. No LLM — pure deterministic.

```
Before:
  Complete task → "How did it go?" bottom sheet → user taps chips → data stored but unused

After:
  Complete task → toast: "Took 45 min — you estimated 30." (instant, no interaction required)
```

### What's being removed

The completion notes system is unused beyond being stored in the DB. Removing:
- `mobile/components/CompletionNotesSheet.tsx` — DELETE file
- `web/components/CompletionNotesModal.tsx` — DELETE file
- `shared/constants/completionReasons.ts` — DELETE file

Keeping:
- `completion_notes` DB column and SQLite field — KEEP (historical data, still exported in CSV)
- `completeTask()` signature in shared hooks — KEEP but stop passing `completion_notes`

### Files

- **Create:** `shared/utils/completionFeedback.ts` — deterministic one-liner generator
- **Create:** `tests/unit/shared/utils/completionFeedback.test.ts`
- **Delete:** `mobile/components/CompletionNotesSheet.tsx`
- **Delete:** `web/components/CompletionNotesModal.tsx`
- **Delete:** `shared/constants/completionReasons.ts`
- **Modify:** `mobile/app/(tabs)/index.tsx` — remove sheet, add feedback toast
- **Modify:** `mobile/app/(screens)/view-task.tsx` — remove sheet + notes display
- **Modify:** `mobile/app/(tabs)/_calendar/TaskDetailSheet.tsx` — remove notes display
- **Modify:** `web/components/TasksPageContent.tsx` — remove modal, add feedback toast
- **Modify:** `web/components/ViewTaskContent.tsx` — remove modal + notes display

---

### Task 3.1: Create `completionFeedback` utility

**Files:**
- Create: `shared/utils/completionFeedback.ts`
- Create: `tests/unit/shared/utils/completionFeedback.test.ts`

- [ ] **Step 1: Write tests first**

```typescript
// tests/unit/shared/utils/completionFeedback.test.ts
import { describe, it, expect } from 'vitest';
import { getCompletionFeedback } from '@shared/utils/completionFeedback';

describe('getCompletionFeedback', () => {
  it('returns null when no estimate', () => {
    expect(getCompletionFeedback({ estimatedMinutes: null, actualMinutes: 20 })).toBeNull();
  });

  it('returns null when no actual time tracked', () => {
    expect(getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: null })).toBeNull();
  });

  it('praises accurate estimate (within 20%)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: 34 });
    expect(msg).toContain('Spot on');
  });

  it('flags underestimate (actual > 150% of estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 30, actualMinutes: 60 });
    expect(msg).toContain('twice');
  });

  it('flags overestimate (actual < 50% of estimate)', () => {
    const msg = getCompletionFeedback({ estimatedMinutes: 60, actualMinutes: 20 });
    expect(msg).toContain('faster');
  });

  it('uses tag in message when provided', () => {
    const msg = getCompletionFeedback({
      estimatedMinutes: 30,
      actualMinutes: 60,
      primaryTag: 'design',
    });
    expect(msg).toContain('design');
  });
});
```

- [ ] **Step 2: Run tests to confirm failure**

```bash
npm run test:shared -- tests/unit/shared/utils/completionFeedback.test.ts
# Expected: FAIL
```

- [ ] **Step 3: Implement `getCompletionFeedback`**

```typescript
// shared/utils/completionFeedback.ts

export interface CompletionFeedbackInput {
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  primaryTag?: string | null;
}

/**
 * Returns a one-sentence completion insight comparing estimate vs actual.
 * Returns null if there's insufficient data to say anything meaningful.
 */
export function getCompletionFeedback(input: CompletionFeedbackInput): string | null {
  const { estimatedMinutes, actualMinutes, primaryTag } = input;

  if (!estimatedMinutes || !actualMinutes || estimatedMinutes < 1 || actualMinutes < 1) {
    return null;
  }

  const ratio = actualMinutes / estimatedMinutes;
  const tag = primaryTag ? ` for ${primaryTag} tasks` : '';

  if (ratio >= 0.8 && ratio <= 1.2) {
    return `Spot on — estimated ${estimatedMinutes} min, took ${actualMinutes} min.`;
  }

  if (ratio >= 2) {
    return `Took about twice as long as estimated (${actualMinutes} min vs ${estimatedMinutes} min)${tag}.`;
  }

  if (ratio > 1.2) {
    const pct = Math.round((ratio - 1) * 100);
    return `Took ${pct}% longer than estimated (${actualMinutes} min vs ${estimatedMinutes} min)${tag}.`;
  }

  if (ratio <= 0.5) {
    return `Finished faster than expected — ${actualMinutes} min vs ${estimatedMinutes} min estimated${tag}.`;
  }

  // ratio < 0.8 — slightly under
  return `Finished a bit ahead of schedule — ${actualMinutes} min vs ${estimatedMinutes} min estimated.`;
}
```

- [ ] **Step 4: Run tests**

```bash
npm run test:shared -- tests/unit/shared/utils/completionFeedback.test.ts
# Expected: PASS
```

- [ ] **Step 5: Commit**

```bash
git add shared/utils/completionFeedback.ts tests/unit/shared/utils/completionFeedback.test.ts
git commit -m "feat(ai): add deterministic completion feedback utility"
```

---

### Task 3.2: Delete completion notes system

**Files:**
- Delete: `mobile/components/CompletionNotesSheet.tsx`
- Delete: `web/components/CompletionNotesModal.tsx`
- Delete: `shared/constants/completionReasons.ts`

- [ ] **Step 1: Delete the three files**

```bash
rm mobile/components/CompletionNotesSheet.tsx
rm web/components/CompletionNotesModal.tsx
rm shared/constants/completionReasons.ts
```

- [ ] **Step 2: Remove imports and usage from `mobile/app/(tabs)/index.tsx`**

- Remove `import { CompletionNotesSheet }` line
- Remove the `showCompletionSheet` / `completingTask` state variables
- In the completion handler: remove the sheet trigger, call `completeTask(id)` directly with no notes
- Remove `<CompletionNotesSheet ...>` from JSX

- [ ] **Step 3: Remove imports and usage from `mobile/app/(screens)/view-task.tsx`**

- Remove `import { CompletionNotesSheet }` line
- Remove sheet state variables (`showCompletionSheet`, etc.)
- Call `completeTask(id)` directly with no notes in the completion handler
- Remove `<CompletionNotesSheet ...>` from JSX
- Remove the `{isCompleted && task.completion_notes ? (...) }` block that displays stored notes

- [ ] **Step 4: Remove notes display from `mobile/app/(tabs)/_calendar/TaskDetailSheet.tsx`**

- Remove the `{task.completion_notes && (...)}` display block

- [ ] **Step 5: Remove `CompletionNotesModal` from `web/components/TasksPageContent.tsx`**

- Remove `import { CompletionNotesModal }` line
- Remove `completingTask` state and the `handleCompletionSubmit` function
- In `onComplete` on `TaskCard`: call `completeTask(id)` directly with no notes
- Remove `<CompletionNotesModal ...>` from JSX

- [ ] **Step 6: Remove `CompletionNotesModal` from `web/components/ViewTaskContent.tsx`**

- Remove `import { CompletionNotesModal }` line
- Remove sheet state variables
- Call `handleComplete()` directly with no notes in the completion handler
- Remove `<CompletionNotesModal ...>` from JSX
- Remove the `{isCompleted && task.completion_notes && (...)}` display block

- [ ] **Step 7: Run type checks to catch any remaining references**

```bash
npm run web:typecheck && npm run mobile:typecheck
# Fix any remaining import errors
```

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "refactor: remove completion notes popup and unused data"
```

---

### Task 3.3: Wire feedback toast on web

**Files:**
- Modify: `web/components/TasksPageContent.tsx`
- Modify: `web/components/ViewTaskContent.tsx`

- [ ] **Step 1: Add toast to `TasksPageContent.tsx` completion handler**

After `completeTask(id)` succeeds, compute and show feedback:

```typescript
import { getCompletionFeedback } from '@shared/utils/completionFeedback';
import { toast } from 'sonner';

// In the onComplete handler, after await completeTask(id):
const completedTask = tasks.find((t) => t.id === id);
const feedback = getCompletionFeedback({
  estimatedMinutes: completedTask?.estimated_minutes ?? null,
  actualMinutes: completedTask?.actual_seconds != null
    ? Math.round(completedTask.actual_seconds / 60)
    : null,
  primaryTag: completedTask?.task_tags?.[0]?.tags?.name ?? null,
});
if (feedback) {
  toast(feedback, { duration: 4000 });
}
```

- [ ] **Step 2: Add toast to `ViewTaskContent.tsx` completion handler**

Same pattern — after `handleComplete()` resolves.

- [ ] **Step 3: Verify**

```bash
npm run web:dev
# Complete a task that has an estimate + tracked time
# Expected: toast appears with one-sentence feedback, no popup shown
```

- [ ] **Step 4: Commit**

```bash
git add web/components/TasksPageContent.tsx web/components/ViewTaskContent.tsx
git commit -m "feat(ai): show completion feedback toast on web"
```

---

### Task 3.4: Wire feedback toast on mobile

**Files:**
- Modify: `mobile/app/(tabs)/index.tsx`
- Modify: `mobile/app/(screens)/view-task.tsx`

- [ ] **Step 1: Add toast to `index.tsx` completion handler**

After `completeTask(id)` resolves (the direct call from Task 3.2):

```typescript
import { getCompletionFeedback } from '@shared/utils/completionFeedback';
import Toast from 'react-native-toast-message';

// After completeTask succeeds:
const feedback = getCompletionFeedback({
  estimatedMinutes: task.estimated_minutes ?? null,
  actualMinutes: task.actual_seconds != null ? Math.round(task.actual_seconds / 60) : null,
  primaryTag: task.task_tags?.[0]?.tags?.name ?? null,
});
if (feedback) {
  Toast.show({ type: 'info', text1: feedback, visibilityTime: 4000 });
}
```

- [ ] **Step 2: Add toast to `view-task.tsx` completion handler**

Same pattern after the direct `completeTask` call.

- [ ] **Step 3: Verify on device**

```bash
npm run mobile:start
# Complete a timed task
# Expected: feedback toast appears immediately, no bottom sheet shown
```

- [ ] **Step 4: Commit**

```bash
git add mobile/app/\(tabs\)/index.tsx mobile/app/\(screens\)/view-task.tsx
git commit -m "feat(ai): show completion feedback toast on mobile"
```

---

## Phase 4: Goal Drift Nudges

**Goal:** If the user has an active goal whose associated tag or project hasn't had a completed task in 5+ days, show an inline nudge on the tasks screen. No LLM — deterministic, uses existing goal + task data.

```
┌─────────────────────────────────────────────────────────┐
│ 💡 "fitness" goal — no tasks completed in 6 days         │
│                                              [Dismiss]   │
└─────────────────────────────────────────────────────────┘
```

### Files

- **Create:** `shared/utils/goalDrift.ts` — compute which goals have drifted
- **Create:** `tests/unit/shared/utils/goalDrift.test.ts`
- **Modify:** `web/app/(app)/tasks/` — show drift nudge banner above task list
- **Modify:** `mobile/app/(tabs)/index.tsx` — show drift nudge banner above task list

---

### Task 4.1: Create `goalDrift` utility

**Files:**
- Create: `shared/utils/goalDrift.ts`
- Create: `tests/unit/shared/utils/goalDrift.test.ts`

- [ ] **Step 1: Write tests first**

```typescript
// tests/unit/shared/utils/goalDrift.test.ts
import { describe, it, expect } from 'vitest';
import { getDriftedGoals } from '@shared/utils/goalDrift';

const now = new Date('2026-03-22T12:00:00Z');

const makeGoal = (tag: string | null, project: string | null) => ({
  id: '1', tag_id: tag ? 'tag-1' : null, project_id: project ? 'proj-1' : null,
  tag_name: tag, project_name: project,
});

const makeTask = (tagName: string | null, projectId: string | null, completedAt: string) => ({
  task_tags: tagName ? [{ tags: { name: tagName } }] : [],
  project_id: projectId,
  completed_at: completedAt,
});

describe('getDriftedGoals', () => {
  it('returns empty when no goals', () => {
    expect(getDriftedGoals([], [], now)).toEqual([]);
  });

  it('flags goal when last matching task > 5 days ago', () => {
    const goal = makeGoal('fitness', null);
    const tasks = [makeTask('fitness', null, '2026-03-15T12:00:00Z')]; // 7 days ago
    const result = getDriftedGoals([goal], tasks, now);
    expect(result).toHaveLength(1);
    expect(result[0].daysSince).toBe(7);
    expect(result[0].label).toBe('fitness');
  });

  it('does not flag goal with recent activity', () => {
    const goal = makeGoal('fitness', null);
    const tasks = [makeTask('fitness', null, '2026-03-21T12:00:00Z')]; // 1 day ago
    expect(getDriftedGoals([goal], tasks, now)).toHaveLength(0);
  });

  it('flags goal with no matching tasks at all', () => {
    const goal = makeGoal('fitness', null);
    expect(getDriftedGoals([goal], [], now)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run tests to confirm failure**

```bash
npm run test:shared -- tests/unit/shared/utils/goalDrift.test.ts
# Expected: FAIL
```

- [ ] **Step 3: Implement `getDriftedGoals`**

```typescript
// shared/utils/goalDrift.ts

const DRIFT_THRESHOLD_DAYS = 5;

export interface GoalLike {
  id: string;
  tag_id: string | null;
  project_id: string | null;
  tag_name: string | null;
  project_name: string | null;
}

export interface TaskLike {
  task_tags?: Array<{ tags?: { name: string } | null }>;
  project_id?: string | null;
  completed_at?: string | null;
}

export interface DriftedGoal {
  goalId: string;
  label: string;
  daysSince: number;
}

export function getDriftedGoals(
  goals: GoalLike[],
  completedTasks: TaskLike[],
  now: Date = new Date(),
): DriftedGoal[] {
  const result: DriftedGoal[] = [];

  for (const goal of goals) {
    const label = goal.tag_name ?? goal.project_name ?? 'Goal';

    const matchingTasks = completedTasks.filter((t) => {
      if (goal.tag_name) {
        return (t.task_tags ?? []).some((tt) => tt.tags?.name === goal.tag_name);
      }
      if (goal.project_id) {
        return t.project_id === goal.project_id;
      }
      return false;
    });

    if (matchingTasks.length === 0) {
      result.push({ goalId: goal.id, label, daysSince: Infinity });
      continue;
    }

    const mostRecent = matchingTasks
      .filter((t) => t.completed_at)
      .sort((a, b) => new Date(b.completed_at!).getTime() - new Date(a.completed_at!).getTime())[0];

    if (!mostRecent?.completed_at) {
      result.push({ goalId: goal.id, label, daysSince: Infinity });
      continue;
    }

    const daysSince = Math.floor(
      (now.getTime() - new Date(mostRecent.completed_at).getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysSince >= DRIFT_THRESHOLD_DAYS) {
      result.push({ goalId: goal.id, label, daysSince });
    }
  }

  return result.slice(0, 1); // show max 1 nudge at a time to avoid overwhelm
}
```

- [ ] **Step 4: Run tests**

```bash
npm run test:shared -- tests/unit/shared/utils/goalDrift.test.ts
# Expected: PASS
```

- [ ] **Step 5: Commit**

```bash
git add shared/utils/goalDrift.ts tests/unit/shared/utils/goalDrift.test.ts
git commit -m "feat(ai): add goal drift detection utility"
```

---

### Task 4.2: Show goal drift nudge on web tasks screen

**Files:**
- Modify: `web/app/(app)/tasks/` (the tasks page content component)

- [ ] **Step 1: Fetch goals in the tasks page**

Import and use `useGoals` (already exists in shared hooks) in the tasks page component.

- [ ] **Step 2: Compute drifted goals**

```typescript
import { getDriftedGoals } from '@shared/utils/goalDrift';

const { goals } = useGoals();
const driftedGoals = getDriftedGoals(goals ?? [], completedTasks, new Date());
const nudge = driftedGoals[0] ?? null;
```

- [ ] **Step 3: Render nudge banner**

Above the task list (below the header), conditionally render:

```tsx
{nudge && (
  <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground mb-3">
    <span>💡</span>
    <span>
      <strong>{nudge.label}</strong> goal —{' '}
      {nudge.daysSince === Infinity
        ? 'no tasks completed yet'
        : `no tasks completed in ${nudge.daysSince} days`}
    </span>
    <button
      className="ml-auto text-xs underline"
      onClick={() => setDismissedNudgeId(nudge.goalId)}
    >
      Dismiss
    </button>
  </div>
)}
```

Track dismissed nudge ID in local `useState` (not persisted — resets on page load, which is fine).

- [ ] **Step 4: Verify**

```bash
npm run web:dev
# Set up a goal with a tag, don't complete any tasks with that tag
# Navigate to /tasks — nudge should appear
```

- [ ] **Step 5: Commit**

```bash
git add web/app/\(app\)/tasks/
git commit -m "feat(ai): show goal drift nudge on web tasks screen"
```

---

### Task 4.3: Show goal drift nudge on mobile tasks screen

**Files:**
- Modify: `mobile/app/(tabs)/index.tsx`

- [ ] **Step 1: Fetch goals**

Import `useGoals` and compute drift in the tasks tab screen.

- [ ] **Step 2: Render nudge banner**

Above the `FlatList` of tasks:

```tsx
{nudge && !dismissedNudgeId && (
  <View style={styles.driftNudge}>
    <Text style={styles.driftNudgeText}>
      💡 <Text style={{ fontWeight: '600' }}>{nudge.label}</Text> goal —{' '}
      {nudge.daysSince === Infinity ? 'no tasks yet' : `${nudge.daysSince} days idle`}
    </Text>
    <Pressable onPress={() => setDismissedNudgeId(nudge.goalId)}>
      <Text style={styles.driftNudgeDismiss}>Dismiss</Text>
    </Pressable>
  </View>
)}
```

Add styles:
```typescript
driftNudge: {
  flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  backgroundColor: Colors.secondary, borderRadius: 8, paddingHorizontal: 12,
  paddingVertical: 8, marginHorizontal: 16, marginBottom: 8,
},
driftNudgeText: { color: Colors.textMuted, fontSize: 13, flex: 1 },
driftNudgeDismiss: { color: Colors.primary, fontSize: 12, marginLeft: 8 },
```

- [ ] **Step 3: Verify on device**

```bash
npm run mobile:start
# Expected: nudge banner appears at top of tasks list when a goal has drifted
```

- [ ] **Step 4: Commit**

```bash
git add mobile/app/\(tabs\)/index.tsx
git commit -m "feat(ai): show goal drift nudge on mobile tasks screen"
```

---

## What's NOT in This Plan

| Deferred | Rationale |
|----------|-----------|
| AI Daily Planner | New edge function + significant new UI; separate plan after calendar integration |
| Drop `ai_insights_credits` table from DB | Leave for a cleanup migration after the new system is proven in prod; data is harmless |
| Persist dismissed goal nudges across sessions | Adds storage complexity; session-level dismiss is good enough for v1 |
| Smart estimates in `edit-task` | `edit-task` has different UX context; add after `add-task` is validated |
| Groq narration quality improvements | Narration already working; new prompt tuning is a separate initiative |

## What Already Exists

| Capability | Reused in this plan? |
|------------|---------------------|
| `suggest-task` edge function | ✅ Phase 2 reuses directly |
| `useSuggestTask` hook | ✅ Phase 2 extends it |
| `useGoals` hook | ✅ Phase 4 uses directly |
| `useCompletedTasks` context | ✅ Phase 4 uses for drift calc |
| `sonner` toast (web) | ✅ Phase 3 uses for feedback |
| `react-native-toast-message` (mobile) | ✅ Phase 3 uses for feedback |
| `buildInsights()` in edge function | ✅ Phase 1 keeps it unchanged |
| `task_analyses` table | ✅ Phase 1 keeps it, just removes credit gating |

## Execution Order

Phases are independent — each ships value alone. Recommended order:

1. **Phase 1** (highest leverage — removes friction immediately, opens insights to more users)
2. **Phase 2** (existing feature, just needs UX promotion — highest impact per line of code)
3. **Phase 3** (new but simple — deterministic, no edge function changes)
4. **Phase 4** (most novel UX — introduces proactive AI surface)
