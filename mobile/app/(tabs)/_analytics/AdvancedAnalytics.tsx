import { Colors } from '@/constants/colors';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import {
  buildSlimTasks,
  buildTimeEntries,
  buildTimeEntriesByTag,
  computeAllGroupStats,
} from '@shared/utils/advancedAnalytics';
import type { Task } from '@shared/types';
import React, { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PatternSection } from './PatternSection';
import { TimeByTagSection } from './TimeByTagSection';
import { TimeDistributionSection } from './TimeDistributionSection';

interface AdvancedAnalyticsProps {
  tasks: Task[];
}

export function AdvancedAnalytics({ tasks }: AdvancedAnalyticsProps) {
  const { projects, loading: projectsLoading } = useProjects();
  const { tagsByTaskId, loading: tagsLoading } = useTaskTags();

  const { projectPatterns, tagPatterns, timeEntries, tagTimeEntries } = useMemo(() => {
    const slim = buildSlimTasks(tasks, projects, tagsByTaskId);
    const patterns = computeAllGroupStats(slim);
    return {
      projectPatterns: patterns.filter((p) => p.groupType === 'project'),
      tagPatterns: patterns.filter((p) => p.groupType === 'tag'),
      timeEntries: buildTimeEntries(tasks, projects),
      tagTimeEntries: buildTimeEntriesByTag(tasks, tagsByTaskId),
    };
  }, [tasks, projects, tagsByTaskId]);

  if (projectsLoading || tagsLoading) {
    return (
      <View style={{ paddingVertical: 24, alignItems: 'center' }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  return (
    <>
      <PatternSection
        title="Project Accuracy"
        icon="folder-open"
        patterns={projectPatterns}
        emptyMessage="Complete a task with time tracked in a project to see accuracy patterns."
      />
      <PatternSection
        title="Tag Accuracy"
        icon="pricetag"
        patterns={tagPatterns}
        emptyMessage="Complete a task with time tracked and a tag to see accuracy patterns."
      />
      <TimeDistributionSection entries={timeEntries} />
      <TimeByTagSection entries={tagTimeEntries} />
    </>
  );
}
