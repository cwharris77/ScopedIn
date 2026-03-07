/**
 * Richer task data fetch for AI analysis.
 * Fetches tasks with project, tags, priority, time; computes accuracy by project/tag and trends.
 */

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { calculatePerTaskAccuracy } from './accuracy.ts';

export interface TaskForAnalysis {
  id: string;
  name: string;
  category: string | null;
  estimated_minutes: number;
  actual_seconds: number | null;
  completed_at: string | null;
  started_at: string | null;
  completion_notes: string | null;
  priority: number;
  project_id: string | null;
  project?: { name: string; color: string | null } | null;
  task_tags?: Array<{ tag_id: string; tags: { name: string } | null } | null> | null;
}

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

export interface RicherTaskData {
  tasks: TaskForAnalysis[];
  cleanTasks: TaskForAnalysis[];
  outliers: OutlierFlag[];
  ratioPatterns: RatioPattern[];
  overallAccuracy: number;
  accuracyByProject: Record<string, number>;
  accuracyByTag: Record<string, number>;
  trendSummary: string;
  taskDataForPrompt: Array<{
    title: string;
    category: string;
    project: string;
    tags: string[];
    priority: number;
    expectedMin: number;
    actualMin: number;
    ratio: number | null;
    completedAt: string | null;
    completionNotes: string | null;
  }>;
}

const TASK_LIMIT = 50;
const PROMPT_TASK_LIMIT = 10;

/** Group tasks by week (Monday as start), compute accuracy per week, return trend summary. */
function computeTrendSummary(tasks: TaskForAnalysis[]): string {
  const withDates = tasks.filter((t) => t.completed_at);
  if (withDates.length < 2) return 'Not enough data for trend yet.';

  const byWeek = new Map<string, TaskForAnalysis[]>();
  for (const task of withDates) {
    const date = new Date(task.completed_at!);
    const day = date.getDay();
    const monday = new Date(date);
    monday.setDate(date.getDate() - ((day + 6) % 7));
    const key = monday.toISOString().slice(0, 10);
    const group = byWeek.get(key) || [];
    group.push(task);
    byWeek.set(key, group);
  }

  const weeks = Array.from(byWeek.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, weekTasks]) => calculatePerTaskAccuracy(weekTasks));

  if (weeks.length < 2) return 'Not enough weeks for trend yet.';
  const recent = weeks[weeks.length - 1]!;
  const previous = weeks[weeks.length - 2]!;
  const diff = recent - previous;
  if (diff > 5) return `Improving — up ${diff}% from last week.`;
  if (diff < -5) return `Dipping — down ${Math.abs(diff)}% from last week.`;
  return 'Stable — similar to last week.';
}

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

export function detectOutliers(tasks: TaskForAnalysis[]): {
  cleanTasks: TaskForAnalysis[];
  flags: OutlierFlag[];
} {
  const overallMedian = medianRatio(tasks);
  const flags: OutlierFlag[] = [];
  const cleanTasks: TaskForAnalysis[] = [];

  for (const t of tasks) {
    const actualMinutesRaw = (t.actual_seconds ?? 0) / 60;
    const expectedMin = t.estimated_minutes;
    const roundedDisplayMin = Math.round(actualMinutesRaw);

    if (!t.actual_seconds || t.actual_seconds === 0) {
      flags.push({ taskId: t.id, title: t.name, reason: 'no_time_tracked', actualMin: roundedDisplayMin, expectedMin });
      continue;
    }

    if (actualMinutesRaw > 480) {
      flags.push({ taskId: t.id, title: t.name, reason: 'possible_timer_runaway', actualMin: roundedDisplayMin, expectedMin });
      continue;
    }

    if (expectedMin > 0) {
      const ratio = actualMinutesRaw / expectedMin;
      if (ratio > overallMedian * 3 || ratio < overallMedian * 0.25) {
        flags.push({ taskId: t.id, title: t.name, reason: 'statistical_outlier', actualMin: roundedDisplayMin, expectedMin });
        continue;
      }
    }

    cleanTasks.push(t);
  }

  return { cleanTasks, flags };
}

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

  const byProject = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const name = t.project?.name ?? 'No project';
    byProject.set(name, [...(byProject.get(name) ?? []), t]);
  }
  for (const [project, pts] of byProject) addPattern(pts, project, 'project');

  const byCategory = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const name = t.category ?? 'Uncategorized';
    byCategory.set(name, [...(byCategory.get(name) ?? []), t]);
  }
  for (const [category, cts] of byCategory) addPattern(cts, category, 'category');

  return patterns.sort((a, b) => Math.abs(b.medianRatio - 1) - Math.abs(a.medianRatio - 1));
}

export async function fetchRicherTaskData(
  supabase: SupabaseClient,
  userId: string
): Promise<RicherTaskData> {
  const { data: completedTasks, error: tasksError } = await supabase
    .from('tasks')
    .select(
      `
      id,
      name,
      category,
      estimated_minutes,
      actual_seconds,
      completed_at,
      started_at,
      completion_notes,
      priority,
      project_id,
      project:projects(name, color),
      task_tags(tag_id, tags(name))
    `
    )
    .eq('user_id', userId)
    .eq('status', 'completed')
    .order('completed_at', { ascending: false })
    .limit(TASK_LIMIT);

  if (tasksError) throw tasksError;
  if (!completedTasks?.length) {
    return {
      tasks: [],
      cleanTasks: [],
      outliers: [],
      ratioPatterns: [],
      overallAccuracy: 0,
      accuracyByProject: {},
      accuracyByTag: {},
      trendSummary: 'No completed tasks yet.',
      taskDataForPrompt: [],
    };
  }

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
    const actualMinutesRaw = (t.actual_seconds ?? 0) / 60;
    const expectedMin = t.estimated_minutes;
    const roundedDisplayMin = Math.round(actualMinutesRaw);
    return {
      title: t.name,
      category: t.category || 'Uncategorized',
      project: t.project?.name ?? 'No project',
      tags: tagNames.length ? tagNames : ['Untagged'],
      priority: t.priority,
      expectedMin,
      actualMin: roundedDisplayMin,
      ratio: expectedMin > 0 ? Math.round((actualMinutesRaw / expectedMin) * 100) / 100 : null,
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
}
