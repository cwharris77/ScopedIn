'use client';

import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import type { SortOption, TaskPriorityName } from '@shared/constants';
import type { Project, Tag, Task } from '@shared/types';

interface TasksListViewProps {
  activeTasks: Task[];
  completedTasks: Task[];
  tags: Tag[];
  projects: Project[];
  tagsByTaskId: Map<string, Tag[]>;
  projectMap: Map<string, Project>;
  selectedTagIds: Set<string>;
  selectedProjectId: string | null;
  selectedPriority: TaskPriorityName | null;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: SortOption;
  onTagToggle: (tagId: string) => void;
  onProjectChange: (projectId: string | null) => void;
  onPriorityChange: (priority: TaskPriorityName | null) => void;
  onClearFilters: () => void;
  onSortChange: (sort: SortOption) => void;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
  fromView: 'calendar' | 'list';
}

/**
 * List view for tasks page. Includes FilterBar (sort + filters) and task sections.
 */
export function TasksListView({
  activeTasks,
  completedTasks,
  tags,
  projects,
  tagsByTaskId,
  projectMap,
  selectedTagIds,
  selectedProjectId,
  selectedPriority,
  searchQuery,
  onSearchChange,
  sortOption,
  onTagToggle,
  onProjectChange,
  onPriorityChange,
  onClearFilters,
  onSortChange,
  onStart,
  onPause,
  onComplete,
  onDelete,
  fromView,
}: TasksListViewProps) {
  return (
    <>
      <FilterBar
        tags={tags}
        projects={projects}
        selectedTagIds={selectedTagIds}
        selectedProjectId={selectedProjectId}
        selectedPriority={selectedPriority}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        onTagToggle={onTagToggle}
        onProjectChange={onProjectChange}
        onPriorityChange={onPriorityChange}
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
                onDelete={onDelete}
                fromView={fromView}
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
                onStart={onStart}
                onPause={onPause}
                onComplete={onComplete}
                onDelete={onDelete}
                fromView={fromView}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
