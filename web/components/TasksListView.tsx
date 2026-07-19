'use client';

import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import type { SortOption, TaskPriorityName } from '@shared/constants';
import type { Project, Tag, Task } from '@shared/types';
import { useState } from 'react';

const COMPLETED_TASKS_WINDOW_LABEL = '90 days';

interface TasksListViewProps {
  activeTasks: Task[];
  completedTasks: Task[];
  onLoadOlderCompleted?: () => Promise<unknown>;
  olderCompletedLoaded?: boolean;
  tags: Tag[];
  projects: Project[];
  tagsByTaskId: Map<string, Tag[]>;
  projectMap: Map<string, Project>;
  selectedTagIds: Set<string>;
  selectedProjectIds: Set<string>;
  selectedPriorities: Set<TaskPriorityName>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: SortOption;
  onTagToggle: (tagId: string) => void;
  onProjectToggle: (projectId: string) => void;
  onPriorityToggle: (priority: TaskPriorityName) => void;
  onClearFilters: () => void;
  onSortChange: (sort: SortOption) => void;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * List view for tasks page. Includes FilterBar (sort + filters) and task sections.
 */
export function TasksListView({
  activeTasks,
  completedTasks,
  onLoadOlderCompleted,
  olderCompletedLoaded = false,
  tags,
  projects,
  tagsByTaskId,
  projectMap,
  selectedTagIds,
  selectedProjectIds,
  selectedPriorities,
  searchQuery,
  onSearchChange,
  sortOption,
  onTagToggle,
  onProjectToggle,
  onPriorityToggle,
  onClearFilters,
  onSortChange,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
}: TasksListViewProps) {
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const handleLoadOlderCompleted = async () => {
    if (!onLoadOlderCompleted) return;
    setIsLoadingOlder(true);
    await onLoadOlderCompleted();
    setIsLoadingOlder(false);
  };

  const noFiltersActive =
    selectedTagIds.size === 0 &&
    selectedProjectIds.size === 0 &&
    selectedPriorities.size === 0 &&
    !searchQuery;
  const allEmpty = noFiltersActive && activeTasks.length === 0 && completedTasks.length === 0;

  if (allEmpty) {
    return (
      <div className="mt-16 flex flex-col items-center gap-6 text-center">
        <div>
          <h2 className="mb-2 text-lg font-semibold text-white">Start with an estimate</h2>
          <p className="max-w-sm text-sm leading-relaxed text-gray-400">
            Add a task and guess how long it&apos;ll take. When you finish, log the actual time.
            That gap is where the insight comes from.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className="rounded-md bg-background-secondary px-3 py-1.5">Estimate</span>
          <span>&#8594;</span>
          <span className="rounded-md bg-background-secondary px-3 py-1.5">Work</span>
          <span>&#8594;</span>
          <span className="rounded-md bg-background-secondary px-3 py-1.5">See the gap</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <FilterBar
        tags={tags}
        projects={projects}
        selectedTagIds={selectedTagIds}
        selectedProjectIds={selectedProjectIds}
        selectedPriorities={selectedPriorities}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        onTagToggle={onTagToggle}
        onProjectToggle={onProjectToggle}
        onPriorityToggle={onPriorityToggle}
        onClearFilters={onClearFilters}
        sortOption={sortOption}
        onSortChange={onSortChange}
      />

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
                onStart={onStart}
                onPause={onPause}
                onComplete={onComplete}
                onReopen={onReopen}
                onDelete={onDelete}
              />
            ))}
          </div>
        )}
      </section>

      {/* Completed Tasks */}
      {(completedTasks.length > 0 || !olderCompletedLoaded) && (
        <section className="mt-8">
          <h2 className="text-text-muted mb-3 text-sm font-semibold uppercase tracking-wider">
            Completed ({completedTasks.length})
          </h2>
          {completedTasks.length === 0 ? (
            <p className="bg-background-secondary text-text-muted rounded-xl p-6 text-center text-sm">
              No completed tasks in the last {COMPLETED_TASKS_WINDOW_LABEL}.
            </p>
          ) : (
            <div className="space-y-4">
              {completedTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  project={task.project_id ? (projectMap.get(task.project_id) ?? null) : null}
                  tags={tagsByTaskId.get(task.id)}
                  onStart={onStart}
                  onPause={onPause}
                  onComplete={onComplete}
                  onReopen={onReopen}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
          {!olderCompletedLoaded && onLoadOlderCompleted && (
            <button
              type="button"
              onClick={handleLoadOlderCompleted}
              disabled={isLoadingOlder}
              className="text-primary mt-3 text-sm font-medium hover:underline disabled:opacity-50">
              {isLoadingOlder
                ? 'Loading…'
                : `Show completed tasks older than ${COMPLETED_TASKS_WINDOW_LABEL}`}
            </button>
          )}
        </section>
      )}
    </>
  );
}
