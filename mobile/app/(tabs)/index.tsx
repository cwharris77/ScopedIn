import { TasksCalendarView } from './_calendar/TasksCalendarView';
import { TasksListView } from '@/components/TasksListView';
import { Colors } from '@/constants/colors';
import * as SecureStore from 'expo-secure-store';
import { useCalendarColorMode } from '@shared/hooks/useCalendarColorMode';
import { SortOption, TASK_STATUS, type TaskPriorityName } from '@/constants/tasks';
import { filterTasksByPriority } from '@shared/utils/taskFilters';
import { filterTasksBySearchQuery } from '@shared/utils/taskSearch';
import { sortTasksByOption } from '@shared/utils/taskSort';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { getCompletionFeedback } from '@shared/utils/completionFeedback';
import Toast from 'react-native-toast-message';
import { Project } from '@shared/types';
import { useNetworkState } from '@/hooks/useNetworkState';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const {
    tasks,
    refetch,
    startTask,
    pauseTask,
    completeTask,
    markTaskInProgress,
    deleteTask,
    loadOlderCompleted,
    olderCompletedLoaded,
  } = useTasks();
  const { isConnected } = useNetworkState();
  const isOffline = isConnected === false;
  const { projects } = useProjects();
  const { tags } = useTags();
  const [calendarColorMode, setCalendarColorMode] = useCalendarColorMode({
    getItem: (key) => SecureStore.getItemAsync(key),
    setItem: (key, value) => SecureStore.setItemAsync(key, value),
  });
  const { getTagsForTask } = useTaskTags();

  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [selectedPriorities, setSelectedPriorities] = useState<Set<TaskPriorityName>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // All toggle handlers use functional setState — no external deps, stable references
  const handleTagToggle = useCallback((tagId: string) => {
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  }, []);

  const handleProjectToggle = useCallback((projectId: string) => {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  }, []);

  const handlePriorityToggle = useCallback((priority: TaskPriorityName) => {
    setSelectedPriorities((prev) => {
      const next = new Set(prev);
      if (next.has(priority)) next.delete(priority);
      else next.add(priority);
      return next;
    });
  }, []);

  const handleClearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedProjectIds(new Set());
    setSelectedPriorities(new Set());
    setSelectedTagIds(new Set());
  }, []);

  const processedTasks = useMemo(() => {
    let result = filterTasksBySearchQuery(tasks, searchQuery);
    if (selectedProjectIds.size > 0) {
      result = result.filter((t) => t.project_id && selectedProjectIds.has(t.project_id));
    }
    if (selectedTagIds.size > 0) {
      result = result.filter((t) => {
        const taskTags = getTagsForTask(t.id);
        return taskTags.some((tag) => selectedTagIds.has(tag.id));
      });
    }
    result = filterTasksByPriority(result, selectedPriorities);
    return sortTasksByOption(result, sortBy);
  }, [
    tasks,
    searchQuery,
    selectedTagIds,
    selectedProjectIds,
    selectedPriorities,
    getTagsForTask,
    sortBy,
  ]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const activeTasks = useMemo(
    () => processedTasks.filter((t) => t.status !== TASK_STATUS.COMPLETED),
    [processedTasks]
  );
  const completedTasks = useMemo(
    () => processedTasks.filter((t) => t.status === TASK_STATUS.COMPLETED),
    [processedTasks]
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  // Use startTask return value for analytics so tasks is not a dep
  const handleStartTask = useCallback(
    async (id: string) => {
      const { data } = await startTask(id);
      posthog.capture(POSTHOG_EVENTS.TASK_STARTED, {
        priority: data?.priority ?? null,
        has_project: Boolean(data?.project_id),
      });
    },
    [startTask]
  );

  const handlePauseTask = useCallback(
    async (id: string) => {
      await pauseTask(id);
      posthog.capture(POSTHOG_EVENTS.TASK_PAUSED);
    },
    [pauseTask]
  );

  const handleCompleteTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      const { data, error } = await completeTask(id);
      if (error || !data) return;
      posthog.capture(POSTHOG_EVENTS.TASK_COMPLETED, {
        priority: task?.priority ?? null,
        has_project: Boolean(task?.project_id),
      });
      const primaryTag = getTagsForTask(id)[0]?.name ?? null;
      const feedback = getCompletionFeedback({
        estimatedMinutes: data.estimated_minutes ?? null,
        actualMinutes: data.actual_seconds != null ? Math.round(data.actual_seconds / 60) : null,
        primaryTag,
      });
      if (feedback) {
        Toast.show({ type: 'info', text1: feedback, visibilityTime: 4000 });
      }
    },
    [completeTask, tasks, getTagsForTask]
  );

  const handleReopenTask = useCallback(
    async (id: string) => {
      await markTaskInProgress(id);
      posthog.capture(POSTHOG_EVENTS.TASK_REOPENED);
    },
    [markTaskInProgress]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      await deleteTask(id);
      posthog.capture(POSTHOG_EVENTS.TASK_DELETED);
    },
    [deleteTask]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.viewContainer}>
        {/* List view — keep mounted, hide when calendar shown to avoid bump on switch */}
        <View
          style={[styles.viewPane, viewMode !== 'list' && styles.viewPaneHidden]}
          pointerEvents={viewMode === 'list' ? 'auto' : 'none'}>
          <TasksListView
            activeTasks={activeTasks}
            completedTasks={completedTasks}
            allTasksCount={tasks.length}
            onLoadOlderCompleted={loadOlderCompleted}
            olderCompletedLoaded={olderCompletedLoaded}
            tags={tags}
            projects={projects}
            getTagsForTask={getTagsForTask}
            projectMap={projectMap}
            selectedTagIds={selectedTagIds}
            selectedProjectIds={selectedProjectIds}
            selectedPriorities={selectedPriorities}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            sortBy={sortBy}
            onTagToggle={handleTagToggle}
            onProjectToggle={handleProjectToggle}
            onPriorityToggle={handlePriorityToggle}
            onClearFilters={handleClearAllFilters}
            onClearAllFilters={handleClearAllFilters}
            filterPopoverOpen={filterPopoverOpen}
            onFilterPopoverOpenChange={setFilterPopoverOpen}
            onSortChange={setSortBy}
            onViewModeChange={() => setViewMode('calendar')}
            onStart={handleStartTask}
            onPause={handlePauseTask}
            onComplete={handleCompleteTask}
            onReopen={handleReopenTask}
            onDelete={handleDeleteTask}
            onRefresh={isOffline ? undefined : handleRefresh}
            refreshing={refreshing}
            isOffline={isOffline}
          />
        </View>
        {/* Calendar view — mount when tasks exist so it initializes in background */}
        {tasks.length > 0 && (
          <View
            style={[styles.viewPane, viewMode !== 'calendar' && styles.viewPaneHidden]}
            pointerEvents={viewMode === 'calendar' ? 'auto' : 'none'}>
            <TasksCalendarView
              tasks={tasks}
              projects={projects}
              colorMode={calendarColorMode}
              onColorModeChange={setCalendarColorMode}
              onViewModeChange={() => setViewMode('list')}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  viewContainer: {
    flex: 1,
    position: 'relative',
  },
  viewPane: {
    ...StyleSheet.absoluteFillObject,
  },
  viewPaneHidden: {
    opacity: 0,
  },
});
