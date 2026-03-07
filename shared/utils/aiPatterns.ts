/**
 * Pure functions for AI insight pattern analysis.
 * Mirrored in supabase/functions/analyze-tasks/data.ts (Deno can't import from workspace).
 * Keep in sync when changing logic.
 */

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

function medianRatio(tasks: SlimTask[]): number {
  const ratios = tasks
    .filter((t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0)
    .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes);
  if (ratios.length === 0) return 1;
  ratios.sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  return ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;
}

export function detectOutliers(tasks: SlimTask[]): {
  cleanTasks: SlimTask[];
  flags: OutlierFlag[];
} {
  const overallMedian = medianRatio(tasks);
  const flags: OutlierFlag[] = [];
  const cleanTasks: SlimTask[] = [];

  for (const t of tasks) {
    const actualMinutes = (t.actual_seconds ?? 0) / 60;
    const expectedMin = t.estimated_minutes;
    const actualMin = Math.round(actualMinutes); // rounded only for payload display

    if (!t.actual_seconds || t.actual_seconds === 0) {
      flags.push({ taskId: t.id, title: t.name, reason: 'no_time_tracked', actualMin, expectedMin });
      continue;
    }

    if (actualMinutes > 480) {
      flags.push({
        taskId: t.id,
        title: t.name,
        reason: 'possible_timer_runaway',
        actualMin,
        expectedMin,
      });
      continue;
    }

    if (expectedMin > 0) {
      const ratio = actualMinutes / expectedMin;
      if (ratio > overallMedian * 3 || ratio < overallMedian * 0.25) {
        flags.push({ taskId: t.id, title: t.name, reason: 'statistical_outlier', actualMin, expectedMin });
        continue;
      }
    }

    cleanTasks.push(t);
  }

  return { cleanTasks, flags };
}

export function computeRatioPatterns(tasks: SlimTask[]): RatioPattern[] {
  const patterns: RatioPattern[] = [];

  function addPattern(groupTasks: SlimTask[], group: string, groupType: RatioPattern['groupType']) {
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

    if (median > 0.8 && median < 1.2) return;

    const confidence: Confidence =
      eligible.length >= 5 ? 'high' : eligible.length >= 3 ? 'medium' : 'low';
    const exampleTasks = eligible.slice(0, 2).map((t) => ({
      title: t.name,
      actualMin: Math.round(t.actual_seconds! / 60),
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
  const byTag = new Map<string, SlimTask[]>();
  for (const t of tasks) {
    const names = t.tagNames?.length ? t.tagNames : ['Untagged'];
    for (const name of names) {
      byTag.set(name, [...(byTag.get(name) ?? []), t]);
    }
  }
  for (const [tag, tagTasks] of byTag) addPattern(tagTasks, tag, 'tag');

  // Group by project
  const byProject = new Map<string, SlimTask[]>();
  for (const t of tasks) {
    const name = t.projectName ?? 'No project';
    byProject.set(name, [...(byProject.get(name) ?? []), t]);
  }
  for (const [project, pts] of byProject) addPattern(pts, project, 'project');

  // Group by category
  const byCategory = new Map<string, SlimTask[]>();
  for (const t of tasks) {
    const name = t.category ?? 'Uncategorized';
    byCategory.set(name, [...(byCategory.get(name) ?? []), t]);
  }
  for (const [category, cts] of byCategory) addPattern(cts, category, 'category');

  return patterns.sort((a, b) => Math.abs(b.medianRatio - 1) - Math.abs(a.medianRatio - 1));
}
