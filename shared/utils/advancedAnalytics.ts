import type { Project, Tag, Task } from '@shared/types';
import type { Confidence, RatioPattern, SlimTask } from './aiPatterns';

const UNTAGGED_LABEL = 'Untagged';

export interface ProjectTimeEntry {
  projectName: string;
  actualMinutes: number;
}

export interface TagTimeEntry {
  tagName: string;
  actualMinutes: number;
}

export function buildSlimTasks(
  tasks: Task[],
  projects: Project[],
  tagsByTaskId: Map<string, Tag[]>
): SlimTask[] {
  const projectMap = new Map(projects.map((p) => [p.id, p.name]));
  return tasks.map((t) => ({
    id: t.id,
    name: t.name,
    estimated_minutes: t.estimated_minutes ?? 0,
    actual_seconds: t.actual_seconds ?? null,
    projectName: t.project_id ? (projectMap.get(t.project_id) ?? null) : null,
    tagNames: (tagsByTaskId.get(t.id) ?? []).map((tag) => tag.name),
  }));
}

/**
 * Like computeRatioPatterns but includes all groups with ≥1 eligible task,
 * regardless of deviation magnitude. Use this when you want to show all groups
 * including well-estimated ones. Single-task groups are included with 'low' confidence.
 */
export function computeAllGroupStats(tasks: SlimTask[]): RatioPattern[] {
  const patterns: RatioPattern[] = [];

  function addPattern(groupTasks: SlimTask[], group: string, groupType: RatioPattern['groupType']) {
    const eligible = groupTasks.filter(
      (t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0
    );
    if (eligible.length < 1) return;

    const ratios = eligible
      .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes)
      .sort((a, b) => a - b);
    const mid = Math.floor(ratios.length / 2);
    const median =
      ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;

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

  const byTag = new Map<string, SlimTask[]>();
  for (const t of tasks) {
    const names = t.tagNames?.length ? t.tagNames : [UNTAGGED_LABEL];
    for (const name of names) {
      const arr = byTag.get(name);
      if (arr) arr.push(t);
      else byTag.set(name, [t]);
    }
  }
  for (const [tag, tagTasks] of byTag) addPattern(tagTasks, tag, 'tag');

  const byProject = new Map<string, SlimTask[]>();
  for (const t of tasks) {
    const name = t.projectName ?? 'No project';
    const arr = byProject.get(name);
    if (arr) arr.push(t);
    else byProject.set(name, [t]);
  }
  for (const [project, pts] of byProject) addPattern(pts, project, 'project');

  return patterns.sort((a, b) => Math.abs(b.medianRatio - 1) - Math.abs(a.medianRatio - 1));
}

export function buildTimeEntriesByTag(
  tasks: Task[],
  tagsByTaskId: Map<string, Tag[]>,
): TagTimeEntry[] {
  const secondsByTag = new Map<string, number>();

  for (const t of tasks) {
    if (!t.actual_seconds || t.actual_seconds <= 0) continue;
    const tags = tagsByTaskId.get(t.id);
    const names = tags?.length ? tags.map((tag) => tag.name) : [UNTAGGED_LABEL];
    const share = t.actual_seconds / names.length;
    for (const name of names) {
      secondsByTag.set(name, (secondsByTag.get(name) ?? 0) + share);
    }
  }

  return Array.from(secondsByTag.entries()).map(([tagName, totalSeconds]) => ({
    tagName,
    actualMinutes: Math.round(totalSeconds / 60),
  }));
}

export function buildTimeEntries(tasks: Task[], projects: Project[]): ProjectTimeEntry[] {
  const projectMap = new Map(projects.map((p) => [p.id, p.name]));
  const secondsByProject = new Map<string, number>();

  for (const t of tasks) {
    if (!t.actual_seconds || t.actual_seconds <= 0) continue;
    const name = t.project_id ? (projectMap.get(t.project_id) ?? 'No project') : 'No project';
    secondsByProject.set(name, (secondsByProject.get(name) ?? 0) + t.actual_seconds);
  }

  return Array.from(secondsByProject.entries()).map(([projectName, totalSeconds]) => ({
    projectName,
    actualMinutes: Math.round(totalSeconds / 60),
  }));
}
