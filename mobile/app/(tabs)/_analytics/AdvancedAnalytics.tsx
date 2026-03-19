import { Colors } from '@/constants/colors';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { computeRatioPatterns, detectOutliers } from '@shared/utils/aiPatterns';
import type { Task } from '@shared/types';
import React, { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PatternSection } from './PatternSection';
import { TimeDistributionSection } from './TimeDistributionSection';
import { buildSlimTasks, buildTimeEntries } from './analyticsUtils';

interface AdvancedAnalyticsProps {
  tasks: Task[];
}

export function AdvancedAnalytics({ tasks }: AdvancedAnalyticsProps) {
  const { projects, loading: projectsLoading } = useProjects();
  const { tagsByTaskId, loading: tagsLoading } = useTaskTags();

  const { projectPatterns, tagPatterns, timeEntries } = useMemo(() => {
    const slim = buildSlimTasks(tasks, projects, tagsByTaskId);
    const { cleanTasks } = detectOutliers(slim);
    const patterns = computeRatioPatterns(cleanTasks);
    return {
      projectPatterns: patterns.filter((p) => p.groupType === 'project'),
      tagPatterns: patterns.filter((p) => p.groupType === 'tag'),
      timeEntries: buildTimeEntries(tasks, projects),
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
        emptyMessage="Complete tasks in 2+ projects to see patterns"
      />
      <PatternSection
        title="Tag Accuracy"
        icon="pricetag"
        patterns={tagPatterns}
        emptyMessage="Add tags to tasks to see patterns"
      />
      <TimeDistributionSection entries={timeEntries} />
    </>
  );
}
