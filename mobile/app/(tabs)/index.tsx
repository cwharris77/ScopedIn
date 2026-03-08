import { TasksCalendarView } from './_calendar/TasksCalendarView';
import { TasksListView } from '@/components/TasksListView';
import { CompletionNotesSheet } from '@/components/CompletionNotesSheet';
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
import { Project } from '@/lib/supabase';
import { useNetworkState } from '@/hooks/useNetworkState';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const { tasks, refetch, startTask, pauseTask, completeTask, markTaskInProgress, deleteTask } =
    useTasks();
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
  const [completingTask, setCompletingTask] = useState<{
    id: string;
    task: (typeof tasks)[0];
  } | null>(null);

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

  // Keep a ref to tasks so handleCompleteClick can read the current list
  // without adding tasks to its dependency array
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;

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

  const handleCompleteClick = useCallback((id: string) => {
    const task = tasksRef.current.find((t) => t.id === id);
    if (task) setCompletingTask({ id, task });
  }, []); // tasksRef is a ref — stable, not a dep

  const handleCompletionSubmit = useCallback(
    async (notes: string | null): Promise<boolean> => {
      if (!completingTask) return false;
      const { data, error } = await completeTask(completingTask.id, {
        completion_notes: notes ?? undefined,
      });
      if (error || !data) return false;
      posthog.capture(POSTHOG_EVENTS.TASK_COMPLETED, {
        has_completion_notes: Boolean(notes),
        priority: completingTask.task.priority,
        has_project: Boolean(completingTask.task.project_id),
      });
      setCompletingTask(null);
      return true;
    },
    [completingTask, completeTask]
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
            onComplete={handleCompleteClick}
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
      {completingTask && (
        <CompletionNotesSheet
          task={completingTask.task}
          visible
          onClose={() => setCompletingTask(null)}
          onSubmit={handleCompletionSubmit}
        />
      )}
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
