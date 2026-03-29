'use client';

import { useProjects } from '@shared/hooks/useProjects';
import { useTaskTags } from '@shared/hooks/useTaskTags';
import {
  buildSlimTasks,
  buildTimeEntries,
  buildTimeEntriesByTag,
  computeAllGroupStats,
} from '@shared/utils/advancedAnalytics';
import { getTierLimits } from '@shared/utils/tierGating';
import { useProfile } from '@shared/hooks/useProfile';
import type { Task } from '@shared/types';
import { useMemo } from 'react';
import Link from 'next/link';
import { PatternChart } from './PatternChart';
import { TimeByProjectChart } from './TimeByProjectChart';
import { TimeByTagChart } from './TimeByTagChart';

interface Props {
  tasks: Task[];
}

export function AdvancedAnalyticsDashboard({ tasks }: Props) {
  const { tier, loading: profileLoading } = useProfile();
  const { projects, loading: projectsLoading } = useProjects();
  const { tagsByTaskId, loading: tagsLoading } = useTaskTags();

  const canAdvancedAnalytics = getTierLimits(tier).canAdvancedAnalytics;

  const { projectPatterns, tagPatterns, timeEntries, tagTimeEntries } = useMemo(() => {
    if (!canAdvancedAnalytics) {
      return { projectPatterns: [], tagPatterns: [], timeEntries: [], tagTimeEntries: [] };
    }
    const slim = buildSlimTasks(tasks, projects, tagsByTaskId);
    const patterns = computeAllGroupStats(slim);
    return {
      projectPatterns: patterns.filter((p) => p.groupType === 'project'),
      tagPatterns: patterns.filter((p) => p.groupType === 'tag'),
      timeEntries: buildTimeEntries(tasks, projects),
      tagTimeEntries: buildTimeEntriesByTag(tasks, tagsByTaskId),
    };
  }, [canAdvancedAnalytics, tasks, projects, tagsByTaskId]);

  if (profileLoading || projectsLoading || tagsLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-48 animate-pulse rounded-xl bg-background-secondary" />
        ))}
      </div>
    );
  }

  if (!canAdvancedAnalytics) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-2">Advanced Analytics</h2>
        <p className="text-sm text-text-secondary mb-4">
          Per-project and per-tag accuracy breakdowns are a Pro feature.
        </p>
        <Link href="/upgrade?feature=analytics" className="text-sm text-primary hover:underline">
          Upgrade to Pro →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-white">Advanced Analytics</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <PatternChart
          title="Project Accuracy"
          patterns={projectPatterns}
          emptyMessage="Complete a task with time tracked in a project to see accuracy patterns."
        />
        <PatternChart
          title="Tag Accuracy"
          patterns={tagPatterns}
          emptyMessage="Complete a task with time tracked and a tag to see accuracy patterns."
        />
        <TimeByProjectChart entries={timeEntries} />
        <TimeByTagChart entries={tagTimeEntries} />
      </div>
    </div>
  );
}
