import type { Project } from '@shared/types';
import type { Tag } from '@shared/types';
import type { Task } from '@shared/types';
import type { SlimTask } from '@shared/utils/aiPatterns';
import type { ProjectTimeEntry } from './TimeDistributionSection';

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

export function buildTimeEntries(tasks: Task[], projects: Project[]): ProjectTimeEntry[] {
  const projectMap = new Map(projects.map((p) => [p.id, p.name]));
  const minutesByProject = new Map<string, number>();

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
