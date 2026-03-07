# AI Insight Rebuild Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace motivational AI fluff with quantitative, data-driven insights by pre-computing ratio patterns and outliers in TypeScript, then asking the AI only to format findings it cannot hallucinate.

**Architecture:** TypeScript computes `actual/expected` ratio patterns per tag/project/category and flags suspect data before invoking Gemini. The AI receives pre-computed structured findings and formats them into concrete sentences — it does no arithmetic. Prompts explicitly ban all motivational language.

**Tech Stack:** Deno/TypeScript edge function, Gemini 2.0 Flash, `data.ts` / `prompts.ts` / `index.ts` in `supabase/functions/analyze-tasks/`.

---

## Task 1: Increase task fetch limit + add ratio helper

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`

The current `TASK_LIMIT = 10` is too small for computing per-tag and per-project patterns. Increase to 50 so patterns have enough samples. The last 10 clean tasks are still passed as raw data to the prompt.

**Step 1: Change the constant**

In `data.ts`, change:
```ts
const TASK_LIMIT = 10;
```
to:
```ts
const TASK_LIMIT = 50;
const PROMPT_TASK_LIMIT = 10; // how many raw tasks to show in the prompt
```

**Step 2: Add a `medianRatio` helper**

Add this pure function above `computeTrendSummary`:

```ts
/** Compute median actual/expected ratio for a set of tasks. Returns 1 if insufficient data. */
function medianRatio(tasks: TaskForAnalysis[]): number {
  const ratios = tasks
    .filter((t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0)
    .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes);
  if (ratios.length === 0) return 1;
  ratios.sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  return ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;
}
```

**Step 3: Commit**
```bash
git add supabase/functions/analyze-tasks/data.ts
git commit -m "feat(ai): increase task fetch limit to 50, add medianRatio helper"
```

---

## Task 2: Add outlier detection

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`

**Step 1: Add types**

Add after the `RicherTaskData` interface:

```ts
export type OutlierReason = 'no_time_tracked' | 'possible_timer_runaway' | 'statistical_outlier';

export interface OutlierFlag {
  taskId: string;
  title: string;
  reason: OutlierReason;
  actualMin: number;
  expectedMin: number;
}
```

**Step 2: Write the failing test first**

In `tests/unit/shared/services/llm/` — wait, this is a Deno edge function. Tests live adjacent to the function or via `deno test`. For now, add manual test cases in a comment block, and rely on the `npm test` suite for the JS outlier logic we'll add to `shared/` in Task 7. Proceed to implementation.

**Step 3: Implement `detectOutliers`**

Add this function after `medianRatio`:

```ts
export function detectOutliers(tasks: TaskForAnalysis[]): {
  cleanTasks: TaskForAnalysis[];
  flags: OutlierFlag[];
} {
  const overallMedian = medianRatio(tasks);
  const flags: OutlierFlag[] = [];
  const cleanTasks: TaskForAnalysis[] = [];

  for (const t of tasks) {
    const actualMin = Math.round((t.actual_seconds ?? 0) / 60);
    const expectedMin = t.estimated_minutes;

    // No time tracked — skip entirely
    if (!t.actual_seconds || t.actual_seconds === 0) {
      flags.push({ taskId: t.id, title: t.name, reason: 'no_time_tracked', actualMin, expectedMin });
      continue;
    }

    // >8 hours — likely forgot to stop timer
    if (actualMin > 480) {
      flags.push({ taskId: t.id, title: t.name, reason: 'possible_timer_runaway', actualMin, expectedMin });
      continue;
    }

    // Statistical outlier — >3x or <0.25x the overall median ratio
    if (expectedMin > 0) {
      const ratio = actualMin / expectedMin;
      if (ratio > overallMedian * 3 || ratio < overallMedian * 0.25) {
        flags.push({ taskId: t.id, title: t.name, reason: 'statistical_outlier', actualMin, expectedMin });
        continue;
      }
    }

    cleanTasks.push(t);
  }

  return { cleanTasks, flags };
}
```

**Step 4: Commit**
```bash
git add supabase/functions/analyze-tasks/data.ts
git commit -m "feat(ai): add outlier detection — flags no-time, >8hr, statistical outliers"
```

---

## Task 3: Add pre-computed ratio pattern analysis

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`

**Step 1: Add types**

```ts
export type Confidence = 'low' | 'medium' | 'high';

export interface RatioPattern {
  group: string;
  groupType: 'tag' | 'project' | 'category';
  medianRatio: number;    // e.g. 2.5 means tasks take 2.5x longer than estimated
  sampleN: number;
  confidence: Confidence; // low=2, medium=3-4, high=5+
  exampleTasks: Array<{ title: string; actualMin: number; expectedMin: number }>;
}
```

**Step 2: Implement `computeRatioPatterns`**

```ts
export function computeRatioPatterns(tasks: TaskForAnalysis[]): RatioPattern[] {
  const patterns: RatioPattern[] = [];

  function addPattern(
    groupTasks: TaskForAnalysis[],
    group: string,
    groupType: RatioPattern['groupType']
  ) {
    const eligible = groupTasks.filter(
      (t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0
    );
    if (eligible.length < 2) return;

    const ratios = eligible
      .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes)
      .sort((a, b) => a - b);
    const mid = Math.floor(ratios.length / 2);
    const median =
      ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;

    // Only surface patterns with >20% deviation from 1.0
    if (median > 0.8 && median < 1.2) return;

    const confidence: Confidence = eligible.length >= 5 ? 'high' : eligible.length >= 3 ? 'medium' : 'low';
    const exampleTasks = eligible.slice(0, 2).map((t) => ({
      title: t.name,
      actualMin: Math.round((t.actual_seconds! / 60)),
      expectedMin: t.estimated_minutes,
    }));

    patterns.push({
      group,
      groupType,
      medianRatio: Math.round(median * 100) / 100,
      sampleN: eligible.length,
      confidence,
      exampleTasks,
    });
  }

  // Group by tag
  const byTag = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const tagNames = (t.task_tags ?? [])
      .filter((tt): tt is { tag_id: string; tags: { name: string } | null } => tt != null)
      .map((tt) => tt.tags?.name)
      .filter(Boolean) as string[];
    const names = tagNames.length ? tagNames : ['Untagged'];
    for (const name of names) {
      byTag.set(name, [...(byTag.get(name) ?? []), t]);
    }
  }
  for (const [tag, tagTasks] of byTag) addPattern(tagTasks, tag, 'tag');

  // Group by project
  const byProject = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const name = t.project?.name ?? 'No project';
    byProject.set(name, [...(byProject.get(name) ?? []), t]);
  }
  for (const [project, pts] of byProject) addPattern(pts, project, 'project');

  // Group by category
  const byCategory = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const name = t.category ?? 'Uncategorized';
    byCategory.set(name, [...(byCategory.get(name) ?? []), t]);
  }
  for (const [category, cts] of byCategory) addPattern(cts, category, 'category');

  // Sort by most extreme deviation first (most actionable patterns at top)
  return patterns.sort((a, b) => Math.abs(b.medianRatio - 1) - Math.abs(a.medianRatio - 1));
}
```

**Step 3: Commit**
```bash
git add supabase/functions/analyze-tasks/data.ts
git commit -m "feat(ai): add computeRatioPatterns — median actual/expected ratio per tag/project/category"
```

---

## Task 4: Update `RicherTaskData` and wire outliers + patterns

**Files:**
- Modify: `supabase/functions/analyze-tasks/data.ts`

**Step 1: Update the `RicherTaskData` interface**

```ts
export interface RicherTaskData {
  tasks: TaskForAnalysis[];           // all fetched tasks
  cleanTasks: TaskForAnalysis[];      // outliers removed
  outliers: OutlierFlag[];
  ratioPatterns: RatioPattern[];
  overallAccuracy: number;            // computed from cleanTasks
  accuracyByProject: Record<string, number>;
  accuracyByTag: Record<string, number>;
  trendSummary: string;
  taskDataForPrompt: Array<{         // last PROMPT_TASK_LIMIT clean tasks
    title: string;
    category: string;
    project: string;
    tags: string[];
    priority: number;
    expectedMin: number;
    actualMin: number;
    ratio: number;                   // actualMin / expectedMin — explicit ratio
    completedAt: string | null;
    completionNotes: string | null;
  }>;
}
```

**Step 2: Update `fetchRicherTaskData` to use `detectOutliers` and `computeRatioPatterns`**

After fetching `completedTasks`, replace the current processing with:

```ts
const tasks = completedTasks as unknown as TaskForAnalysis[];

const { cleanTasks, flags: outliers } = detectOutliers(tasks);
const ratioPatterns = computeRatioPatterns(cleanTasks);
const overallAccuracy = calculatePerTaskAccuracy(cleanTasks);

// Accuracy by project (clean tasks only)
const byProject = new Map<string, TaskForAnalysis[]>();
for (const t of cleanTasks) {
  const name = t.project?.name ?? 'No project';
  byProject.set(name, [...(byProject.get(name) ?? []), t]);
}
const accuracyByProject: Record<string, number> = {};
for (const [name, arr] of byProject) {
  accuracyByProject[name] = Math.round(calculatePerTaskAccuracy(arr));
}

// Accuracy by tag (clean tasks only)
const byTag = new Map<string, TaskForAnalysis[]>();
for (const t of cleanTasks) {
  const tagNames = (t.task_tags ?? [])
    .filter((tt): tt is { tag_id: string; tags: { name: string } | null } => tt != null)
    .map((tt) => tt.tags?.name)
    .filter(Boolean) as string[];
  const names = tagNames.length ? tagNames : ['Untagged'];
  for (const name of names) {
    byTag.set(name, [...(byTag.get(name) ?? []), t]);
  }
}
const accuracyByTag: Record<string, number> = {};
for (const [name, arr] of byTag) {
  accuracyByTag[name] = Math.round(calculatePerTaskAccuracy(arr));
}

const trendSummary = computeTrendSummary(cleanTasks);

const promptTasks = cleanTasks.slice(0, PROMPT_TASK_LIMIT);
const taskDataForPrompt = promptTasks.map((t) => {
  const tagNames = (t.task_tags ?? [])
    .filter((tt): tt is { tag_id: string; tags: { name: string } | null } => tt != null)
    .map((tt) => tt.tags?.name ?? '')
    .filter(Boolean);
  const actualMin = Math.round((t.actual_seconds ?? 0) / 60);
  const expectedMin = t.estimated_minutes;
  return {
    title: t.name,
    category: t.category || 'Uncategorized',
    project: t.project?.name ?? 'No project',
    tags: tagNames.length ? tagNames : ['Untagged'],
    priority: t.priority,
    expectedMin,
    actualMin,
    ratio: expectedMin > 0 ? Math.round((actualMin / expectedMin) * 100) / 100 : null,
    completedAt: t.completed_at,
    completionNotes: t.completion_notes ?? null,
  };
});

return {
  tasks,
  cleanTasks,
  outliers,
  ratioPatterns,
  overallAccuracy,
  accuracyByProject,
  accuracyByTag,
  trendSummary,
  taskDataForPrompt,
};
```

**Step 3: Commit**
```bash
git add supabase/functions/analyze-tasks/data.ts
git commit -m "feat(ai): wire outlier detection and ratio patterns into RicherTaskData"
```

---

## Task 5: Rewrite prompts

**Files:**
- Modify: `supabase/functions/analyze-tasks/prompts.ts`
- Modify: `supabase/functions/analyze-tasks/prompts/system.md` (keep in sync)
- Modify: `supabase/functions/analyze-tasks/prompts/analysis.md` (keep in sync)

**Step 1: Update `PromptContext` interface**

Replace the existing interface:

```ts
export interface PromptContext {
  overall_accuracy: number;
  clean_task_count: number;
  total_task_count: number;
  outlier_count: number;
  outlier_summary: string;         // e.g. "2 flagged: 'Deploy prod' (8hr runaway), 'Fix login' (no time)"
  patterns_json: string;           // JSON of RatioPattern[]
  trend_summary: string;
  active_goals: string;
  recent_milestones: string;
  task_data_json: string;
}
```

**Step 2: Replace `SYSTEM_PROMPT`**

```ts
const SYSTEM_PROMPT = `# Role

You are a data formatter for a time-tracking app. You receive pre-computed statistics and write them as insight sentences. You do no arithmetic — use only the numbers provided.

## Output format
Return valid JSON with exactly:
- \`summary\`: 1 sentence. State overall accuracy and the single highest-impact pattern. No encouragement.
- \`insights\`: 2–4 sentences, one per pattern. Each MUST include: group name, exact ratio or %, sample size, one example task.
- \`recommendations\`: exactly 1 sentence. Specific and actionable: "When estimating [group] tasks, multiply your estimate by [ratio]x."

## Mandatory rules
- Every insight must cite the exact number from the data (e.g. "2.3x", "40% under")
- Every insight must name the specific group (tag, project, or category)
- Every insight must include sample size: "(n=5)"
- Zero motivational language: no "great job", "keep it up", "impressive", "you're doing well", "fantastic", or any praise
- Do not mention patterns not present in the provided data
- If confidence is "low" (n=2), note it: "early signal (n=2)"
- If goals are set, state the gap: "You are X% from your Y% target"
`;
```

**Step 3: Replace `ANALYSIS_PROMPT`**

```ts
const ANALYSIS_PROMPT = `# Pre-computed analysis

## Overview
- Tasks analyzed: {{clean_task_count}} clean / {{total_task_count}} total ({{outlier_count}} excluded as outliers)
- Overall accuracy: {{overall_accuracy}}% (computed from clean tasks only)
- Trend: {{trend_summary}}
- Goals: {{active_goals}}
- Recent milestones: {{recent_milestones}}

## Detected ratio patterns (sorted by impact, use these for insights)
\`\`\`json
{{patterns_json}}
\`\`\`

## Excluded outliers (do NOT include in insights)
{{outlier_summary}}

## Recent clean task data (for context and examples)
\`\`\`json
{{task_data_json}}
\`\`\`

# Instructions
1. Write one insight per pattern in \`patterns_json\`. Use this template:
   - If ratio > 1: "[Group] tasks take [ratio]x longer than estimated ([n] tasks, [confidence] confidence) — e.g. '[example task]' took [actual]min vs [expected]min."
   - If ratio < 1: "[Group] tasks finish [%] faster than estimated ([n] tasks, [confidence] confidence)."
2. The recommendation must name the highest-ratio group and its exact multiplier.
3. The summary must state overall accuracy and the top pattern.
4. Do not mention outliers in insights — they are excluded data.
`;
```

**Step 4: Update `interpolate`**

```ts
function interpolate(text: string, ctx: PromptContext): string {
  return text
    .replace(/\{\{overall_accuracy\}\}/g, String(ctx.overall_accuracy))
    .replace(/\{\{clean_task_count\}\}/g, String(ctx.clean_task_count))
    .replace(/\{\{total_task_count\}\}/g, String(ctx.total_task_count))
    .replace(/\{\{outlier_count\}\}/g, String(ctx.outlier_count))
    .replace(/\{\{outlier_summary\}\}/g, ctx.outlier_summary)
    .replace(/\{\{patterns_json\}\}/g, ctx.patterns_json)
    .replace(/\{\{trend_summary\}\}/g, ctx.trend_summary)
    .replace(/\{\{active_goals\}\}/g, ctx.active_goals)
    .replace(/\{\{recent_milestones\}\}/g, ctx.recent_milestones)
    .replace(/\{\{task_data_json\}\}/g, ctx.task_data_json);
}
```

**Step 5: Update `.md` files to match (keep in sync)**

Copy the new `SYSTEM_PROMPT` content (without backtick escaping) into `prompts/system.md`.
Copy the new `ANALYSIS_PROMPT` content into `prompts/analysis.md`.

**Step 6: Commit**
```bash
git add supabase/functions/analyze-tasks/prompts.ts \
        supabase/functions/analyze-tasks/prompts/system.md \
        supabase/functions/analyze-tasks/prompts/analysis.md
git commit -m "feat(ai): rewrite prompts — data formatter role, mandatory quantitative format, no motivational language"
```

---

## Task 6: Wire new context into `index.ts`

**Files:**
- Modify: `supabase/functions/analyze-tasks/index.ts`

**Step 1: Update the `promptContext` object**

Find the block that builds `promptContext` and replace it:

```ts
const outlierSummary =
  richerData.outliers.length === 0
    ? 'None'
    : richerData.outliers
        .map((o) => `"${o.title}" (${o.reason.replace(/_/g, ' ')}, actual ${o.actualMin}min vs ${o.expectedMin}min estimated)`)
        .join('; ');

const promptContext: PromptContext = {
  overall_accuracy: richerData.overallAccuracy,
  clean_task_count: richerData.cleanTasks.length,
  total_task_count: richerData.tasks.length,
  outlier_count: richerData.outliers.length,
  outlier_summary: outlierSummary,
  patterns_json: JSON.stringify(richerData.ratioPatterns, null, 2),
  trend_summary: richerData.trendSummary,
  active_goals: activeGoalsStr,
  recent_milestones: recentMilestonesStr,
  task_data_json: JSON.stringify(richerData.taskDataForPrompt, null, 2),
};
```

**Step 2: Verify the code compiles (TypeScript will catch mismatches)**

```bash
cd supabase && npx supabase functions serve analyze-tasks --no-verify-jwt 2>&1 | head -20
```

Expected: function starts without TypeScript errors.

**Step 3: Commit**
```bash
git add supabase/functions/analyze-tasks/index.ts
git commit -m "feat(ai): wire outlier + pattern context into prompt builder"
```

---

## Task 7: Unit tests for outlier detection and pattern analysis

**Files:**
- Create: `tests/unit/shared/services/llm/outlier.test.ts`

Note: `detectOutliers` and `computeRatioPatterns` are in the Deno edge function, not in `shared/`. To unit test them without Deno, extract the pure logic into `shared/utils/aiPatterns.ts` and import from both places.

**Step 1: Extract pure functions to shared**

Create `shared/utils/aiPatterns.ts`:

```ts
export type OutlierReason = 'no_time_tracked' | 'possible_timer_runaway' | 'statistical_outlier';
export interface OutlierFlag {
  taskId: string;
  title: string;
  reason: OutlierReason;
  actualMin: number;
  expectedMin: number;
}
export type Confidence = 'low' | 'medium' | 'high';
export interface RatioPattern {
  group: string;
  groupType: 'tag' | 'project' | 'category';
  medianRatio: number;
  sampleN: number;
  confidence: Confidence;
  exampleTasks: Array<{ title: string; actualMin: number; expectedMin: number }>;
}

export interface SlimTask {
  id: string;
  name: string;
  estimated_minutes: number;
  actual_seconds: number | null;
  category?: string | null;
  projectName?: string | null;
  tagNames?: string[];
}

export function medianRatio(tasks: SlimTask[]): number { /* same impl */ }
export function detectOutliers(tasks: SlimTask[]): { cleanTasks: SlimTask[]; flags: OutlierFlag[] } { /* same impl */ }
export function computeRatioPatterns(tasks: SlimTask[]): RatioPattern[] { /* same impl */ }
```

Then in `data.ts`, import from `shared/utils/aiPatterns.ts` — but wait, Deno can't import from workspace. Keep the Deno copy in `data.ts` and the shared copy in `shared/utils/aiPatterns.ts`. The logic is identical; just maintain both.

**Step 2: Write the tests**

Create `tests/unit/shared/services/llm/aiPatterns.test.ts`:

```ts
import { detectOutliers, computeRatioPatterns } from '@shared/utils/aiPatterns';
import { describe, expect, it } from 'vitest';

const task = (id: string, name: string, expectedMin: number, actualSec: number | null) => ({
  id, name, estimated_minutes: expectedMin, actual_seconds: actualSec,
});

describe('detectOutliers', () => {
  it('flags tasks with no time tracked', () => {
    const { flags } = detectOutliers([task('1', 'No timer', 30, null)]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('no_time_tracked');
  });

  it('flags tasks over 8 hours', () => {
    const { flags } = detectOutliers([task('1', 'Long task', 30, 29000)]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('possible_timer_runaway');
  });

  it('flags statistical outliers (>3x median)', () => {
    const tasks = [
      task('1', 'Normal 1', 30, 1800),  // 1x
      task('2', 'Normal 2', 30, 1800),  // 1x
      task('3', 'Normal 3', 30, 1800),  // 1x
      task('4', 'Outlier',  30, 18000), // 10x — flagged
    ];
    const { cleanTasks, flags } = detectOutliers(tasks);
    expect(cleanTasks).toHaveLength(3);
    expect(flags[0]!.reason).toBe('statistical_outlier');
  });

  it('keeps clean tasks', () => {
    const tasks = [
      task('1', 'A', 30, 1800),
      task('2', 'B', 60, 3600),
    ];
    const { cleanTasks, flags } = detectOutliers(tasks);
    expect(cleanTasks).toHaveLength(2);
    expect(flags).toHaveLength(0);
  });
});

describe('computeRatioPatterns', () => {
  it('returns empty when all tasks are under 20% deviation', () => {
    const tasks = [
      { ...task('1', 'A', 30, 1800), tagNames: ['bug'] },
      { ...task('2', 'B', 30, 1800), tagNames: ['bug'] },
    ];
    const patterns = computeRatioPatterns(tasks);
    expect(patterns).toHaveLength(0);
  });

  it('detects a 2x overrun pattern with 3+ samples', () => {
    const tasks = [
      { ...task('1', 'Bug 1', 30, 3600), tagNames: ['bug'] },
      { ...task('2', 'Bug 2', 30, 3600), tagNames: ['bug'] },
      { ...task('3', 'Bug 3', 30, 3600), tagNames: ['bug'] },
    ];
    const patterns = computeRatioPatterns(tasks);
    const bugPattern = patterns.find((p) => p.group === 'bug');
    expect(bugPattern).toBeDefined();
    expect(bugPattern!.medianRatio).toBe(2);
    expect(bugPattern!.sampleN).toBe(3);
    expect(bugPattern!.confidence).toBe('medium');
  });

  it('assigns high confidence at 5+ samples', () => {
    const tasks = Array.from({ length: 5 }, (_, i) => ({
      ...task(String(i), `Task ${i}`, 30, 3600),
      tagNames: ['feature'],
    }));
    const patterns = computeRatioPatterns(tasks);
    const p = patterns.find((p) => p.group === 'feature');
    expect(p!.confidence).toBe('high');
  });

  it('sorts patterns by most extreme deviation first', () => {
    const tasks = [
      { ...task('1', 'A', 30, 3600), tagNames: ['slow'], projectName: null },   // 2x
      { ...task('2', 'B', 30, 3600), tagNames: ['slow'], projectName: null },
      { ...task('3', 'C', 30, 4500), tagNames: ['slow'], projectName: null },
      { ...task('4', 'D', 30, 900),  tagNames: ['fast'], projectName: null },    // 0.5x
      { ...task('5', 'E', 30, 900),  tagNames: ['fast'], projectName: null },
      { ...task('6', 'F', 30, 900),  tagNames: ['fast'], projectName: null },
    ];
    const patterns = computeRatioPatterns(tasks);
    // Both patterns should appear; highest deviation first
    expect(Math.abs(patterns[0]!.medianRatio - 1)).toBeGreaterThanOrEqual(
      Math.abs(patterns[1]!.medianRatio - 1)
    );
  });
});
```

**Step 3: Run tests to confirm they fail first**
```bash
npx vitest run tests/unit/shared/services/llm/aiPatterns.test.ts
```
Expected: FAIL — `aiPatterns` doesn't exist yet.

**Step 4: Create `shared/utils/aiPatterns.ts`**

Copy the pure logic from the Deno `data.ts` implementations. Use `SlimTask` as the input type (no Supabase-specific imports).

**Step 5: Run tests again**
```bash
npx vitest run tests/unit/shared/services/llm/aiPatterns.test.ts
```
Expected: All pass.

**Step 6: Commit**
```bash
git add shared/utils/aiPatterns.ts tests/unit/shared/services/llm/aiPatterns.test.ts
git commit -m "test(ai): unit tests for outlier detection and ratio pattern analysis"
```

---

## Task 8: Validate end-to-end

**Step 1: Deploy the updated edge function**
```bash
npm run functions:deploy
```

**Step 2: Trigger analysis via the app**

Open the mobile analytics screen or web AI Insights panel. Tap Regenerate.

**Step 3: Check the response looks like**

Expected insight structure:
- Summary: "Overall accuracy is 72% (28 clean tasks). Bug-tagged tasks take 2.3x longer than estimated."
- Insight: "Bug tasks take 2.3x longer than estimated (n=7, high confidence) — e.g. 'Fix auth timeout' took 46min vs 20min."
- Recommendation: "When estimating Bug tasks, multiply your estimate by 2.3x."

NOT expected:
- "Great job!", "Keep it up", "You're doing amazing", "impressive progress"

**Step 4: If the AI drifts back to motivational language**

Add this line at the end of `SYSTEM_PROMPT`:
```
FINAL RULE: If any word of praise or encouragement appears in your response, your output is invalid. Output only data and analysis.
```

**Step 5: Commit any final prompt tuning**
```bash
git add supabase/functions/analyze-tasks/prompts.ts
git commit -m "fix(ai): tighten prompt to eliminate motivational drift"
```

---

## Summary of file changes

| File | Change |
|------|--------|
| `supabase/functions/analyze-tasks/data.ts` | Increase limit, add `detectOutliers`, `computeRatioPatterns`, update `RicherTaskData` |
| `supabase/functions/analyze-tasks/prompts.ts` | New `PromptContext`, rewritten system + analysis prompts |
| `supabase/functions/analyze-tasks/prompts/system.md` | Keep in sync with `SYSTEM_PROMPT` |
| `supabase/functions/analyze-tasks/prompts/analysis.md` | Keep in sync with `ANALYSIS_PROMPT` |
| `supabase/functions/analyze-tasks/index.ts` | Wire new `promptContext` fields |
| `shared/utils/aiPatterns.ts` | Pure functions for testing |
| `tests/unit/shared/services/llm/aiPatterns.test.ts` | Unit tests |
