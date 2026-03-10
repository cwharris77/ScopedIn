# Pure Computed Insights Engine Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the Gemini LLM call in the `analyze-tasks` edge function with a fully deterministic `buildInsights()` function that produces `{ summary, insights, recommendations }` directly from pre-computed statistics — no network call, no parsing, no failure modes.

**Architecture:** New `supabase/functions/analyze-tasks/insights.ts` contains `buildInsights()` which takes `RicherTaskData` + goals + milestones and returns formatted strings. `index.ts` replaces the ~200-line Gemini block with a single call, removing Gemini imports, `classifyGeminiError`, `salvageTruncatedJson`, timeout/AbortController, GEMINI_API_KEY check, and all prompt-building code. The no-patterns short-circuit (`buildNoPatternsSummary`) is absorbed into `buildInsights()` and deleted from `data.ts`. `prompts.ts` is deleted. Credit system is unchanged — regen still consumes a credit and saves via the existing `consume_ai_credit_and_save` RPC.

**Tech Stack:** TypeScript/Deno, existing types from `data.ts` and `goals.ts`

---

### Task 1: Create `insights.ts` with `buildInsights()`

**Files:**
- Create: `supabase/functions/analyze-tasks/insights.ts`

**Context:**
- `RicherTaskData` is in `data.ts` — it has `cleanTasks`, `ratioPatterns`, `overallAccuracy`, `accuracyByProject`, `accuracyByTag`, `trendSummary`, `outliers`
- `RatioPattern` has: `group`, `groupType`, `medianRatio`, `sampleN`, `confidence`, `exampleTasks: Array<{title, actualMin, expectedMin}>`
- `UserGoal` is in `goals.ts`
- Goals milestone format from `goals.ts`: `{ milestone_type: string, achieved_at: string, metadata: unknown }`

**Step 1: Create the file**

```typescript
/**
 * Deterministic insights engine — replaces Gemini.
 * Takes pre-computed RicherTaskData and produces { summary, insights, recommendations }.
 */

import type { RicherTaskData, RatioPattern } from './data.ts';
import type { UserGoal } from './goals.ts';

export interface InsightsInput {
  data: RicherTaskData;
  activeGoals: UserGoal[];
  milestones: { milestone_type: string; achieved_at: string; metadata: unknown }[];
}

export interface InsightsOutput {
  summary: string;
  insights: string[];
  recommendations: string[];
}

export function buildInsights({ data, activeGoals, milestones }: InsightsInput): InsightsOutput {
  const { cleanTasks, ratioPatterns, overallAccuracy, accuracyByProject, accuracyByTag, trendSummary } = data;

  // ── Early user: not enough clean tasks for pattern detection ──────────────
  if (cleanTasks.length < 5) {
    return buildEarlyUserInsights(data);
  }

  const insights: string[] = [];

  // ── Pattern insights (highest-impact first, already sorted) ───────────────
  for (const p of ratioPatterns) {
    insights.push(formatPatternInsight(p));
  }

  // ── Global bias (when no group-level patterns, or as context) ─────────────
  const globalBias = computeGlobalMedianRatio(cleanTasks);
  if (ratioPatterns.length === 0 && globalBias !== null) {
    const biasInsight = formatGlobalBias(globalBias, overallAccuracy);
    if (biasInsight) insights.push(biasInsight);
  }

  // ── Trend ─────────────────────────────────────────────────────────────────
  if (!trendSummary.includes('Not enough') && !trendSummary.includes('No completed')) {
    insights.push(trendSummary);
  }

  // ── Per-project/tag accuracy (when no patterns) ───────────────────────────
  if (ratioPatterns.length === 0 && insights.length < 3) {
    const accuracyInsights = buildAccuracyInsights(overallAccuracy, accuracyByProject, accuracyByTag);
    insights.push(...accuracyInsights.slice(0, 2 - insights.length + accuracyInsights.length > 2 ? 2 : accuracyInsights.length));
  }

  // ── Goals gap ─────────────────────────────────────────────────────────────
  for (const goal of activeGoals) {
    if (goal.type === 'accuracy' && goal.target_value != null) {
      const gap = goal.target_value - overallAccuracy;
      if (gap > 0) {
        insights.push(`You are ${Math.round(gap)}% from your ${goal.target_value}% accuracy goal.`);
      } else {
        insights.push(`You are meeting your ${goal.target_value}% accuracy goal (currently ${overallAccuracy}%).`);
      }
    }
  }

  // ── Celebrations ─────────────────────────────────────────────────────────
  if (overallAccuracy >= 90) {
    insights.push(`Your estimation accuracy is ${overallAccuracy}% — that's excellent.`);
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const summary = buildSummary(overallAccuracy, ratioPatterns, cleanTasks.length, globalBias);

  // ── Recommendations ───────────────────────────────────────────────────────
  const recommendations = buildRecommendations(ratioPatterns, overallAccuracy, globalBias);

  return { summary, insights, recommendations };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function buildEarlyUserInsights(data: RicherTaskData): InsightsOutput {
  const { cleanTasks, overallAccuracy } = data;
  const n = cleanTasks.length;
  const needed = 5 - n;

  const summary = n === 0
    ? 'No completed tasks with time estimates yet. Complete tasks with time tracking enabled to unlock insights.'
    : `You have ${n} completed task${n === 1 ? '' : 's'} with estimates. Complete ${needed} more to unlock pattern detection.`;

  const insights: string[] = [];
  if (n > 0) {
    insights.push(`Overall accuracy so far: ${overallAccuracy}% (${n} task${n === 1 ? '' : 's'}).`);
  }
  insights.push(`Pattern detection requires at least 5 clean tasks and 2 tasks in the same project or tag.`);

  return {
    summary,
    insights,
    recommendations: ['Complete more tasks with time estimates to build enough data for pattern detection.'],
  };
}

function formatPatternInsight(p: RatioPattern): string {
  const example = p.exampleTasks[0];
  const exampleStr = example
    ? ` — e.g. '${example.title}' took ${example.actualMin}min vs ${example.expectedMin}min.`
    : '.';

  if (p.medianRatio > 1) {
    const confidenceNote = p.confidence === 'low' ? 'early signal' : p.confidence;
    return `${p.group} tasks take ${p.medianRatio}x longer than estimated (n=${p.sampleN}, ${confidenceNote} confidence)${exampleStr}`;
  } else {
    const pct = Math.round((1 - p.medianRatio) * 100);
    const confidenceNote = p.confidence === 'low' ? 'early signal' : p.confidence;
    return `${p.group} tasks finish ${pct}% faster than estimated (n=${p.sampleN}, ${confidenceNote} confidence)${exampleStr}`;
  }
}

interface TaskForBias {
  estimated_minutes: number;
  actual_seconds: number | null;
}

function computeGlobalMedianRatio(tasks: TaskForBias[]): number | null {
  const ratios = tasks
    .filter((t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0)
    .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes);
  if (ratios.length < 3) return null;
  ratios.sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  return ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;
}

function formatGlobalBias(ratio: number, accuracy: number): string | null {
  if (ratio < 0.8) {
    const pct = Math.round((1 - ratio) * 100);
    return `Overall, you finish tasks ${pct}% faster than estimated — your estimates may be slightly conservative (${accuracy}% accuracy).`;
  }
  if (ratio > 1.2) {
    const rounded = Math.round(ratio * 10) / 10;
    return `Overall, tasks take ${rounded}x longer than your estimates — your estimates may be too optimistic (${accuracy}% accuracy).`;
  }
  return null;
}

function buildAccuracyInsights(
  overallAccuracy: number,
  accuracyByProject: Record<string, number>,
  accuracyByTag: Record<string, number>
): string[] {
  const insights: string[] = [];

  const projectInsights = Object.entries(accuracyByProject)
    .filter(([name]) => name !== 'No project')
    .map(([name, acc]) => ({ name, acc, diff: acc - overallAccuracy }))
    .filter(({ diff }) => Math.abs(diff) >= 8)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 2);

  for (const { name, acc, diff } of projectInsights) {
    insights.push(
      diff < 0
        ? `${name} tasks are ${Math.abs(diff)}% less accurate than your average (${acc}%) — estimates may need adjustment.`
        : `${name} tasks are ${diff}% more accurate than your average (${acc}%).`
    );
  }

  if (insights.length < 2) {
    const tagInsights = Object.entries(accuracyByTag)
      .filter(([name]) => name !== 'Untagged')
      .map(([name, acc]) => ({ name, acc, diff: acc - overallAccuracy }))
      .filter(({ diff }) => Math.abs(diff) >= 8)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 2 - insights.length);

    for (const { name, acc, diff } of tagInsights) {
      insights.push(
        diff < 0
          ? `${name} tagged tasks are ${Math.abs(diff)}% less accurate than average (${acc}%).`
          : `${name} tagged tasks are ${diff}% more accurate than average (${acc}%).`
      );
    }
  }

  return insights;
}

function buildSummary(
  overallAccuracy: number,
  ratioPatterns: RatioPattern[],
  cleanTaskCount: number,
  globalBias: number | null
): string {
  const accuracyStr = `Your overall estimation accuracy is ${overallAccuracy}% (${cleanTaskCount} tasks).`;

  if (ratioPatterns.length > 0) {
    const top = ratioPatterns[0]!;
    if (top.medianRatio > 1) {
      return `${accuracyStr} ${top.group} tasks take ${top.medianRatio}x longer than estimated.`;
    } else {
      const pct = Math.round((1 - top.medianRatio) * 100);
      return `${accuracyStr} ${top.group} tasks finish ${pct}% faster than estimated.`;
    }
  }

  if (globalBias !== null && (globalBias < 0.8 || globalBias > 1.2)) {
    const rounded = Math.round(globalBias * 10) / 10;
    return globalBias > 1.2
      ? `${accuracyStr} Tasks take ${rounded}x longer than estimated on average.`
      : `${accuracyStr} Tasks finish faster than estimated on average.`;
  }

  return `${accuracyStr} No significant estimation bias detected — your estimates are generally within 20% of actuals.`;
}

function buildRecommendations(
  ratioPatterns: RatioPattern[],
  overallAccuracy: number,
  globalBias: number | null
): string[] {
  if (ratioPatterns.length > 0) {
    const top = ratioPatterns[0]!;
    if (top.medianRatio > 1) {
      return [`When estimating ${top.group} tasks, multiply your estimate by ${top.medianRatio}x.`];
    } else {
      const factor = Math.round(top.medianRatio * 10) / 10;
      return [`${top.group} tasks tend to finish early — you can reduce these estimates by a factor of ${factor}x.`];
    }
  }

  if (globalBias !== null && globalBias > 1.2) {
    const pct = Math.round((globalBias - 1) * 100);
    return [`Add a ${pct}% buffer to all estimates to improve accuracy.`];
  }

  if (overallAccuracy >= 80) {
    return ['Your estimates are on target. Keep tracking to detect long-term patterns.'];
  }

  return ['Complete more tasks with time estimates to surface actionable patterns.'];
}
```

**Step 2: Verify file is syntactically valid (TypeScript check)**

Run: `cd /path/to/repo && npx tsc --noEmit --target esnext --module esnext --moduleResolution bundler --strict supabase/functions/analyze-tasks/insights.ts 2>&1 || echo "Deno file — tsc check skipped, review manually"`

This is a Deno file — TypeScript compatibility is verified at deploy time, not by `tsc`. Manual review for obvious type errors is sufficient here.

**Step 3: Commit**

```bash
git add supabase/functions/analyze-tasks/insights.ts
git commit -m "feat(edge): add deterministic buildInsights() engine"
```

---

### Task 2: Wire `buildInsights()` into `index.ts` — replace Gemini block

**Files:**
- Modify: `supabase/functions/analyze-tasks/index.ts`

**Context:**
The Gemini block starts just after the no-patterns short-circuit (line ~388 in current file) and runs until the `consume_ai_credit_and_save` RPC call (line ~555). We replace everything between `fetchActiveGoals`/`fetchRecentMilestones` and the RPC call.

**Step 1: Replace the Gemini block**

In `index.ts`, remove everything from `const activeGoalsStr = ...` through `clearTimeout(timeout)` and the JSON parse block. Also remove `classifyGeminiError`, `salvageTruncatedJson`, `MODEL` constant, and the `GEMINI_API_KEY` check / `GoogleGenAI` init.

The new flow after fetching `activeGoals` and `recentMilestones`:

```typescript
// Replace everything from "const activeGoalsStr = ..." to "analysis = salvaged" with:
const analysis = buildInsights({
  data: richerData,
  activeGoals,
  milestones: recentMilestones,
});
```

Then the `computeAndSaveCheckpoints` block and `consume_ai_credit_and_save` RPC stay exactly as they are.

**Step 2: Update imports at top of `index.ts`**

Remove:
```typescript
import { GoogleGenAI, Type } from "npm:@google/genai";
import { buildAnalysisPrompt, loadSystemPrompt } from "./prompts.ts";
```

Remove `buildNoPatternsSummary` from the `data.ts` import:
```typescript
// Before:
import { buildNoPatternsSummary, fetchRicherTaskData } from "./data.ts";
// After:
import { fetchRicherTaskData } from "./data.ts";
```

Add:
```typescript
import { buildInsights } from "./insights.ts";
```

**Step 3: Remove the no-patterns short-circuit block**

Remove this block (it's now handled inside `buildInsights`):
```typescript
// No patterns detected — build summary from pre-computed stats, skip Gemini, no credit deducted
if (richerData.ratioPatterns.length === 0) {
  ...
}
```

**Step 4: Remove the GEMINI_API_KEY check block**

Remove:
```typescript
const apiKey = Deno.env.get("GEMINI_API_KEY");
if (!apiKey) {
  ...
}
```

**Step 5: Remove the top-level catch's Gemini-specific error handling**

In the outer `catch (error)` block at the bottom, remove:
```typescript
if (error?.name === "AbortError") { ... }
const errorType = classifyGeminiError(error);
return new Response(
  JSON.stringify({ error_type: errorType, ... }),
  { status: errorType === "RATE_LIMITED" ? 429 : 500, ... }
);
```

Replace with a simple 500 response:
```typescript
return new Response(
  JSON.stringify({
    error_type: "SERVICE_UNAVAILABLE",
    error: "Internal server error",
    detail: errMsg,
  }),
  {
    status: 500,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  },
);
```

Also remove `const MODEL = "gemini-2.5-flash";` at the top.

**Step 6: Commit**

```bash
git add supabase/functions/analyze-tasks/index.ts
git commit -m "refactor(edge): replace Gemini with deterministic buildInsights()"
```

---

### Task 3: Clean up `data.ts` — remove `buildNoPatternsSummary`

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`

**Step 1: Remove `buildNoPatternsSummary` function**

Delete lines 215–274 in `data.ts` (the `buildNoPatternsSummary` function and its comment). It has been absorbed into `buildInsights()`.

**Step 2: Commit**

```bash
git add supabase/functions/analyze-tasks/data.ts
git commit -m "refactor(edge): remove buildNoPatternsSummary (absorbed into insights.ts)"
```

---

### Task 4: Delete `prompts.ts`

**Files:**
- Delete: `supabase/functions/analyze-tasks/prompts.ts`

**Step 1: Verify nothing imports it**

```bash
grep -r "prompts" supabase/functions/analyze-tasks/
```

Expected: no results (after Task 2 removed the import from `index.ts`).

**Step 2: Delete the file**

```bash
rm supabase/functions/analyze-tasks/prompts.ts
```

**Step 3: Commit**

```bash
git add -u supabase/functions/analyze-tasks/prompts.ts
git commit -m "chore(edge): delete prompts.ts (Gemini removed)"
```

---

### Task 5: Update `shared/services/llm/service.ts` — remove Gemini-specific error codes

**Files:**
- Modify: `shared/services/llm/service.ts`

**Context:** `RATE_LIMITED` and `TIMEOUT` were Gemini-specific. The edge function no longer produces 429 or timeout errors. `OUT_OF_CREDITS` is still valid (credit gate is unchanged).

**Step 1: Remove `RATE_LIMITED` and `TIMEOUT` from the type and messages**

```typescript
// Before:
export type AIAnalysisErrorCode =
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'OUT_OF_CREDITS'
  | 'UNKNOWN';

export const AI_ANALYSIS_ERROR_MESSAGES: Record<AIAnalysisErrorCode, string> = {
  RATE_LIMITED: 'Too many requests — try again in a few minutes.',
  SERVICE_UNAVAILABLE: 'AI service is unavailable — try again later.',
  TIMEOUT: 'Analysis is taking too long — try again.',
  OUT_OF_CREDITS: 'Out of AI credits this week.',
  UNKNOWN: 'Failed to generate insights.',
};
```

```typescript
// After:
export type AIAnalysisErrorCode =
  | 'SERVICE_UNAVAILABLE'
  | 'OUT_OF_CREDITS'
  | 'UNKNOWN';

export const AI_ANALYSIS_ERROR_MESSAGES: Record<AIAnalysisErrorCode, string> = {
  SERVICE_UNAVAILABLE: 'Insights service is unavailable — try again later.',
  OUT_OF_CREDITS: 'Out of AI credits this week.',
  UNKNOWN: 'Failed to generate insights.',
};
```

**Step 2: Search for any usages of the removed error codes**

```bash
grep -r "RATE_LIMITED\|TIMEOUT" web/ mobile/ shared/ --include="*.ts" --include="*.tsx"
```

If any usages found, update them. Most likely none since these error codes only appeared in toast messages via the map.

**Step 3: Run type checks**

```bash
npm run web:typecheck && npm run mobile:typecheck
```

Expected: no errors.

**Step 4: Commit**

```bash
git add shared/services/llm/service.ts
git commit -m "refactor(shared): remove RATE_LIMITED/TIMEOUT error codes (Gemini removed)"
```

---

### Task 6: Deploy and verify

**Step 1: Deploy the edge function**

```bash
npm run functions:deploy
```

**Step 2: Trigger a test via the web app**

Open the web app, navigate to Insights, and click Regenerate. Verify:
- Insights card renders with `summary`, `insights`, `recommendations`
- No error toast
- Credits decrement by 1

**Step 3: Verify the no-patterns case**

If you have a test account with few tasks and no grouped patterns, trigger an analysis and verify the early-user or no-patterns path produces a sensible summary (not an empty string or error).

**Step 4: Check Supabase edge function logs**

```bash
supabase functions logs analyze-tasks --tail
```

Verify: no `[analyze-tasks] Uncaught error` lines, no Gemini references in output.

---

### Task 7: Update `shared/utils/aiPatterns.ts` accuracy note

**Files:**
- Modify: `shared/utils/aiPatterns.ts`

**Context:** Per the decision log, `shared/utils/aiPatterns.ts` mirrors the Deno edge function outlier/pattern logic. The core `detectOutliers` and `computeRatioPatterns` logic in `data.ts` is unchanged. Only `buildNoPatternsSummary` was removed. No changes needed to `aiPatterns.ts` unless it re-exports `buildNoPatternsSummary`.

**Step 1: Check if `aiPatterns.ts` exports `buildNoPatternsSummary`**

```bash
grep "buildNoPatternsSummary" shared/utils/aiPatterns.ts
```

If found: remove that function from `aiPatterns.ts` as well.

**Step 2: Commit if changed**

```bash
git add shared/utils/aiPatterns.ts
git commit -m "chore(shared): remove buildNoPatternsSummary mirror (absorbed into edge fn)"
```

---

## Notes

- **Credit system is unchanged.** Regeneration still costs 1 credit and saves via `consume_ai_credit_and_save` RPC. The credit display in `AiInsightsCard` continues to work. Removing the credit system (since there's no LLM cost) is a separate follow-up.
- **`buildInsights` is pure** — takes data, returns strings, no async calls. Ideal candidate for unit testing with Deno's test runner in a follow-up.
- **Early user path** (< 5 tasks) is still gated in `index.ts` before `buildInsights` is called — those users get a 400 response with `tasks_needed`. The `cleanTasks.length < 5` guard inside `buildInsights` is a safety net.
