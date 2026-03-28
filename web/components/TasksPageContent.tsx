'use client';

import { AddTaskModal } from '@/components/AddTaskModal';
import { DocIngestionModal } from '@/components/DocIngestionModal';
import { TasksCalendarView } from '@/components/TasksCalendarView';
import { TasksListView } from '@/components/TasksListView';
import { useCalendarColorMode } from '@shared/hooks/useCalendarColorMode';
import { useProfile } from '@shared/hooks/useProfile';
import { TASK_STATUS, type SortOption, type TaskPriorityName } from '@shared/constants';
import { filterTasksByPriority } from '@shared/utils/taskFilters';
import { filterTasksBySearchQuery } from '@shared/utils/taskSearch';
import { sortTasksByOption } from '@shared/utils/taskSort';
import { getTierLimits } from '@shared/utils/tierGating';
import { useProjects } from '@shared/hooks/useProjects';
import { useTags } from '@shared/hooks/useTags';
import { useTasks } from '@shared/hooks/useTasks';
import { useTaskTags } from '@shared/hooks/useTaskTags';
import { TaskInsert } from '@shared/types';
import { Calendar, ChevronDown, FileText, List, Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useCallback, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getCompletionFeedback } from '@shared/utils/completionFeedback';
import { toast } from 'sonner';

const localStorageAdapter = {
  getItem: (key: string) =>
    Promise.resolve(typeof window !== 'undefined' ? localStorage.getItem(key) : null),
  setItem: (key: string, value: string) => {
    if (typeof window !== 'undefined') localStorage.setItem(key, value);
    return Promise.resolve();
  },
};

export function TasksPageContent() {
  const {
    tasks,
    loading: tasksLoading,
    addTask: sharedAddTask,
    startTask,
    pauseTask,
    completeTask,
    markTaskInProgress,
    deleteTask,
  } = useTasks();

  const { projects } = useProjects();
  const { tags, loading: tagsLoading } = useTags();
  const [calendarColorMode, setCalendarColorMode] = useCalendarColorMode(localStorageAdapter);
  const { tagsByTaskId, setTaskTags, loading: taskTagsLoading } = useTaskTags();

  const supabase = useMemo(() => createClient(), []);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const searchParams = useSearchParams();
  const viewMode = (searchParams.get('view') as 'calendar' | 'list') || 'list';

  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(new Set());
  const [selectedPriorities, setSelectedPriorities] = useState<Set<TaskPriorityName>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalKey, setAddModalKey] = useState(0);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const { tier } = useProfile();
  const limits = getTierLimits(tier);
  const router = useRouter();

  const loading = tasksLoading || tagsLoading || taskTagsLoading;

  const handleCalendarEventClick = (event: { taskId?: string }) => {
    if (event.taskId) router.push(`/tasks/${event.taskId}`);
  };

  const handleViewModeChange = (mode: 'calendar' | 'list') => {
    posthog.capture(POSTHOG_EVENTS.VIEW_MODE_CHANGED, { view_mode: mode });
    const params = new URLSearchParams(searchParams.toString());
    if (mode === 'list') params.delete('view');
    else params.set('view', mode);
    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : '/', { scroll: false });
  };

  // Filter and sort logic
  const activeTasks = useMemo(() => {
    let filtered = filterTasksBySearchQuery(
      tasks.filter((t) => t.status !== TASK_STATUS.COMPLETED),
      searchQuery
    );
    if (selectedProjectIds.size > 0) {
      filtered = filtered.filter((t) => t.project_id && selectedProjectIds.has(t.project_id));
    }
    if (selectedTagIds.size > 0) {
      filtered = filtered.filter((t) => {
        const taskTags = tagsByTaskId.get(t.id) || [];
        return taskTags.some((tag) => selectedTagIds.has(tag.id));
      });
    }
    filtered = filterTasksByPriority(filtered, selectedPriorities);
    return sortTasksByOption(filtered, sortOption);
  }, [
    tasks,
    searchQuery,
    selectedProjectIds,
    selectedTagIds,
    selectedPriorities,
    sortOption,
    tagsByTaskId,
  ]);

  const completedTasks = useMemo(() => {
    let filtered = filterTasksBySearchQuery(
      tasks.filter((t) => t.status === TASK_STATUS.COMPLETED),
      searchQuery
    );
    if (selectedProjectIds.size > 0) {
      filtered = filtered.filter((t) => t.project_id && selectedProjectIds.has(t.project_id));
    }
    if (selectedTagIds.size > 0) {
      filtered = filtered.filter((t) => {
        const taskTags = tagsByTaskId.get(t.id) || [];
        return taskTags.some((tag) => selectedTagIds.has(tag.id));
      });
    }
    filtered = filterTasksByPriority(filtered, selectedPriorities);
    return sortTasksByOption(filtered, sortOption);
  }, [
    tasks,
    searchQuery,
    selectedProjectIds,
    selectedTagIds,
    selectedPriorities,
    sortOption,
    tagsByTaskId,
  ]);

  const addTask = useCallback(
    async (taskData: Omit<TaskInsert, 'user_id'>, tagIds: string[] = []) => {
      const { data } = await sharedAddTask(taskData);
      if (data) {
        if (tagIds.length > 0) {
          await setTaskTags(data.id, tagIds);
        }
        posthog.capture(POSTHOG_EVENTS.TASK_CREATED, {
          task_id: data.id,
          priority: taskData.priority,
          has_project: !!taskData.project_id,
          has_tags: tagIds.length > 0,
          has_due_date: !!taskData.due_date,
        });
      }
      setShowAddModal(false);
    },
    [sharedAddTask, setTaskTags]
  );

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

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedTagIds(new Set());
    setSelectedProjectIds(new Set());
    setSelectedPriorities(new Set());
  }, []);

  const handleCompleteTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      const { data, error } = await completeTask(id);
      if (error || !data) return;
      posthog.capture(POSTHOG_EVENTS.TASK_COMPLETED, {
        task_id: id,
        priority: task?.priority,
      });
      if (task) {
        const primaryTag = tagsByTaskId.get(id)?.[0]?.name ?? null;
        const feedback = getCompletionFeedback({
          estimatedMinutes: data.estimated_minutes ?? null,
          actualMinutes: data.actual_seconds != null ? Math.round(data.actual_seconds / 60) : null,
          primaryTag,
        });
        if (feedback) toast(feedback, { duration: 4000 });
      }
    },
    [completeTask, tasks, tagsByTaskId]
  );

  const handleStartTask = useCallback(
    async (id: string) => {
      await startTask(id);
      const task = tasks.find((t) => t.id === id);
      posthog.capture(POSTHOG_EVENTS.TASK_STARTED, {
        task_id: id,
        priority: task?.priority,
      });
    },
    [startTask, tasks]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      const task = tasks.find((t) => t.id === id);
      await deleteTask(id);
      posthog.capture(POSTHOG_EVENTS.TASK_DELETED, {
        task_id: id,
        priority: task?.priority,
        status: task?.status,
      });
    },
    [deleteTask, tasks]
  );

  if (loading && tasks.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl w-full flex-col">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="pageheader">Tasks</h1>
        <div className="flex items-center gap-2">
          <div className="bg-background-secondary flex rounded-lg p-1">
            <button
              type="button"
              onClick={() => handleViewModeChange('calendar')}
              aria-pressed={viewMode === 'calendar'}
              aria-label="Switch to calendar view"
              title="Calendar"
              className={`rounded-md p-2 transition ${
                viewMode === 'calendar'
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}>
              <Calendar size={18} />
            </button>
            <button
              type="button"
              onClick={() => handleViewModeChange('list')}
              aria-pressed={viewMode === 'list'}
              aria-label="Switch to list view"
              title="List"
              className={`rounded-md p-2 transition ${
                viewMode === 'list' ? 'bg-primary text-white' : 'text-text-muted hover:text-text'
              }`}>
              <List size={18} />
            </button>
          </div>
          {limits.canDocumentIngestion ? (
            <div className="relative">
              <div className="flex">
                <button
                  onClick={() => {
                    setAddModalKey((k) => k + 1);
                    setShowAddModal(true);
                  }}
                  className="hover:bg-primary-light flex items-center gap-2 rounded-l-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition">
                  <Plus size={18} />
                  Add Task
                </button>
                <button
                  onClick={() => setShowAddDropdown((v) => !v)}
                  aria-label="More actions"
                  className="hover:bg-primary-light flex items-center rounded-r-lg border-l border-white/20 bg-primary px-2 py-2 text-white transition">
                  <ChevronDown size={15} />
                </button>
              </div>
              {showAddDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setShowAddDropdown(false)}
                  />
                  <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border border-border bg-background-secondary py-1 shadow-lg">
                    <button
                      onClick={() => {
                        setShowImportModal(true);
                        setShowAddDropdown(false);
                      }}
                      className="text-text-muted hover:text-text hover:bg-background flex w-full items-center gap-2 px-3 py-2 text-sm transition">
                      <FileText size={14} />
                      Import from file
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => {
                setAddModalKey((k) => k + 1);
                setShowAddModal(true);
              }}
              className="hover:bg-primary-light flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition">
              <Plus size={18} />
              Add Task
            </button>
          )}
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <div className="mt-6 flex flex-1 flex-col min-h-0">
          <TasksCalendarView
            tasks={tasks}
            projects={projects}
            colorMode={calendarColorMode}
            onColorModeChange={setCalendarColorMode}
            onEventClick={handleCalendarEventClick}
          />
        </div>
      ) : (
        <TasksListView
          activeTasks={activeTasks}
          completedTasks={completedTasks}
          tags={tags}
          projects={projects}
          tagsByTaskId={tagsByTaskId}
          projectMap={projectMap}
          selectedTagIds={selectedTagIds}
          selectedProjectIds={selectedProjectIds}
          selectedPriorities={selectedPriorities}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortOption={sortOption}
          onTagToggle={handleTagToggle}
          onProjectToggle={handleProjectToggle}
          onPriorityToggle={handlePriorityToggle}
          onClearFilters={handleClearFilters}
          onSortChange={setSortOption}
          onStart={handleStartTask}
          onPause={pauseTask}
          onComplete={handleCompleteTask}
          onReopen={markTaskInProgress}
          onDelete={handleDeleteTask}
        />
      )}

      {showAddModal && (
        <AddTaskModal
          supabase={supabase}
          key={addModalKey}
          isOpen
          onClose={() => setShowAddModal(false)}
          onAdd={addTask}
          tags={tags}
          projects={projects}
        />
      )}

      {showImportModal && (
        <DocIngestionModal
          supabase={supabase}
          isOpen
          onClose={() => setShowImportModal(false)}
          onAdd={addTask}
        />
      )}
    </div>
  );
}
