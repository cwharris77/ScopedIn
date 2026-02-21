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

export interface RicherTaskData {
  tasks: TaskForAnalysis[];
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
    completedAt: string | null;
    completionNotes: string | null;
  }>;
}

const TASK_LIMIT = 10;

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
      projects(name, color),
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
      overallAccuracy: 0,
      accuracyByProject: {},
      accuracyByTag: {},
      trendSummary: 'No completed tasks yet.',
      taskDataForPrompt: [],
    };
  }

  const tasks = completedTasks as unknown as TaskForAnalysis[];
  const overallAccuracy = calculatePerTaskAccuracy(tasks);

  // Accuracy by project
  const byProject = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const projectName = t.project?.name ?? 'No project';
    const arr = byProject.get(projectName) ?? [];
    arr.push(t);
    byProject.set(projectName, arr);
  }
  const accuracyByProject: Record<string, number> = {};
  for (const [name, arr] of byProject) {
    accuracyByProject[name] = Math.round(calculatePerTaskAccuracy(arr));
  }

  // Accuracy by tag
  const byTag = new Map<string, TaskForAnalysis[]>();
  for (const t of tasks) {
    const tagNames = (t.task_tags ?? [])
      .filter((tt): tt is { tag_id: string; tags: { name: string } | null } => tt != null)
      .map((tt) => tt.tags?.name)
      .filter(Boolean);
    if (tagNames.length === 0) {
      const arr = byTag.get('Untagged') ?? [];
      arr.push(t);
      byTag.set('Untagged', arr);
    } else {
      for (const tagName of tagNames) {
        const arr = byTag.get(tagName!) ?? [];
        arr.push(t);
        byTag.set(tagName!, arr);
      }
    }
  }
  const accuracyByTag: Record<string, number> = {};
  for (const [name, arr] of byTag) {
    accuracyByTag[name] = Math.round(calculatePerTaskAccuracy(arr));
  }

  const trendSummary = computeTrendSummary(tasks);

  const taskDataForPrompt = tasks.map((t) => {
    const tagNames = (t.task_tags ?? [])
      .filter((tt): tt is { tag_id: string; tags: { name: string } | null } => tt != null)
      .map((tt) => tt.tags?.name ?? '')
      .filter(Boolean);
    return {
      title: t.name,
      category: t.category || 'Uncategorized',
      project: t.project?.name ?? 'No project',
      tags: tagNames.length ? tagNames : ['Untagged'],
      priority: t.priority,
      expectedMin: t.estimated_minutes,
      actualMin: Math.round((t.actual_seconds ?? 0) / 60),
      completedAt: t.completed_at,
      completionNotes: t.completion_notes ?? null,
    };
  });

  return {
    tasks,
    overallAccuracy,
    accuracyByProject,
    accuracyByTag,
    trendSummary,
    taskDataForPrompt,
  };
}
