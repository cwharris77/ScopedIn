'use client';

import { AddTaskModal } from '@/components/AddTaskModal';
import { CalendarView } from '@/components/CalendarView';
import { CompletionNotesModal } from '@/components/CompletionNotesModal';
import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import { TASK_STATUS, type SortOption } from '@shared/constants';
import { useProjects } from '@shared/hooks/useProjects';
import { useTags } from '@shared/hooks/useTags';
import { useTasks } from '@shared/hooks/useTasks';
import { useTaskTags } from '@shared/hooks/useTaskTags';
import { Task, TaskInsert } from '@shared/types';
import { Calendar, List, Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

export function TasksPageContent() {
  const {
    tasks,
    loading: tasksLoading,
    addTask: sharedAddTask,
    startTask,
    pauseTask,
    completeTask,
    deleteTask,
  } = useTasks();

  const { projects } = useProjects();
  const { tags, loading: tagsLoading } = useTags();
  const { tagsByTaskId, setTaskTags, loading: taskTagsLoading } = useTaskTags();

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const searchParams = useSearchParams();
  const viewFromUrl = (searchParams.get('view') as 'calendar' | 'list') || 'list';
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>(viewFromUrl);

  useEffect(() => {
    setViewMode(viewFromUrl);
  }, [viewFromUrl]);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const [showAddModal, setShowAddModal] = useState(false);
  const [addModalKey, setAddModalKey] = useState(0);
  const [completingTask, setCompletingTask] = useState<{ id: string; task: Task } | null>(null);
  const router = useRouter();

  const loading = tasksLoading || tagsLoading || taskTagsLoading;

  const handleCalendarEventClick = (event: { taskId?: string }) => {
    if (event.taskId) router.push(`/tasks/${event.taskId}/edit?from=${viewMode}`);
  };

  const handleViewModeChange = (mode: 'calendar' | 'list') => {
    setViewMode(mode);
    const params = new URLSearchParams(searchParams.toString());
    if (mode === 'list') params.delete('view');
    else params.set('view', mode);
    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : '/', { scroll: false });
  };

  // Filter and sort logic
  const filterTasks = (taskList: Task[]) => {
    let filtered = taskList;
    if (selectedProjectId) {
      filtered = filtered.filter((t) => t.project_id === selectedProjectId);
    }
    if (selectedTagIds.size > 0) {
      filtered = filtered.filter((t) => {
        const taskTags = tagsByTaskId.get(t.id) || [];
        return taskTags.some((tag) => selectedTagIds.has(tag.id));
      });
    }
    return sortTasks(filtered);
  };

  const sortTasks = (taskList: Task[]) => {
    return [...taskList].sort((a, b) => {
      switch (sortOption) {
        case 'newest':
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case 'oldest':
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case 'duration':
          return (b.estimated_minutes || 0) - (a.estimated_minutes || 0);
        default:
          return 0;
      }
    });
  };

  const activeTasks = filterTasks(tasks.filter((t) => t.status !== TASK_STATUS.COMPLETED));
  const completedTasks = filterTasks(tasks.filter((t) => t.status === TASK_STATUS.COMPLETED));

  const addTask = async (taskData: Omit<TaskInsert, 'user_id'>, tagIds: string[] = []) => {
    const { data } = await sharedAddTask(taskData);
    if (data && tagIds.length > 0) {
      await setTaskTags(data.id, tagIds);
    }
    setShowAddModal(false);
  };

  const handleTagToggle = (tagId: string) => {
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  };

  const handleClearFilters = () => {
    setSelectedTagIds(new Set());
    setSelectedProjectId(null);
  };

  const handleCompleteClick = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) setCompletingTask({ id, task });
  };

  const handleCompletionSubmit = async (notes: string | null) => {
    if (!completingTask) return;
    await completeTask(completingTask.id, { completion_notes: notes ?? undefined });
    setCompletingTask(null);
  };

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
              title="List"
              className={`rounded-md p-2 transition ${
                viewMode === 'list'
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}>
              <List size={18} />
            </button>
          </div>
          <button
            onClick={() => {
              setAddModalKey((k) => k + 1);
              setShowAddModal(true);
            }}
            className="hover:bg-primary-light flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition">
            <Plus size={18} />
            Add Task
          </button>
        </div>
      </div>

      <FilterBar
        tags={tags}
        projects={projects}
        selectedTagIds={selectedTagIds}
        selectedProjectId={selectedProjectId}
        onTagToggle={handleTagToggle}
        onProjectChange={setSelectedProjectId}
        onClearFilters={handleClearFilters}
        sortOption={sortOption}
        onSortChange={setSortOption}
      />

      {viewMode === 'calendar' ? (
        <div className="mt-6 flex flex-1 flex-col min-h-0">
          <CalendarView tasks={filterTasks(tasks)} onEventClick={handleCalendarEventClick} />
        </div>
      ) : (
        <>
          {/* Active Tasks */}
          <section className="mt-6">
            <h2 className="text-text-muted mb-3 text-sm font-semibold uppercase tracking-wider">
              Active ({activeTasks.length})
            </h2>
            {activeTasks.length === 0 ? (
              <p className="bg-background-secondary text-text-muted rounded-xl p-6 text-center text-sm">
                No active tasks. Add one to get started!
              </p>
            ) : (
              <div className="space-y-4">
                {activeTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    project={task.project_id ? (projectMap.get(task.project_id) ?? null) : null}
                    tags={tagsByTaskId.get(task.id)}
                    onStart={startTask}
                    onPause={pauseTask}
                    onComplete={handleCompleteClick}
                    onDelete={deleteTask}
                    fromView={viewMode}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Completed Tasks */}
          {completedTasks.length > 0 && (
            <section className="mt-8">
              <h2 className="text-text-muted mb-3 text-sm font-semibold uppercase tracking-wider">
                Completed ({completedTasks.length})
              </h2>
              <div className="space-y-4">
                {completedTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    project={task.project_id ? (projectMap.get(task.project_id) ?? null) : null}
                    tags={tagsByTaskId.get(task.id)}
                    onStart={startTask}
                    onPause={pauseTask}
                    onComplete={handleCompleteClick}
                    onDelete={deleteTask}
                    fromView={viewMode}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {showAddModal && (
        <AddTaskModal
          key={addModalKey}
          isOpen
          onClose={() => setShowAddModal(false)}
          onAdd={addTask}
        />
      )}
      {completingTask && (
        <CompletionNotesModal
          task={completingTask.task}
          isOpen
          onClose={() => setCompletingTask(null)}
          onSubmit={handleCompletionSubmit}
        />
      )}
    </div>
  );
}
