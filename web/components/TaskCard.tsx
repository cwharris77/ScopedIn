'use client';

import { useEffect, useState } from 'react';
import { Project, Task, Tag } from '@shared/types';
import { TASK_STATUS, TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import { secondsToDisplay, minutesToDisplay } from '@shared/utils';
import { Play, Pause, Check, Trash2, Clock, RotateCcw, Pencil, CheckCheck } from 'lucide-react';
import Link from 'next/link';

interface TaskCardProps {
  task: Task;
  project?: Project | null;
  tags?: Tag[];
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
}

const priorityTextColors: Record<string, string> = {
  low: 'text-low-priority',
  medium: 'text-medium-priority',
  high: 'text-high-priority',
};

export function TaskCard({
  task,
  project,
  tags,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
}: TaskCardProps) {
  const priorityName = TaskPriorityValueName[task.priority as TaskPriorityValue] || 'low';
  const isRunning = task.status === TASK_STATUS.RUNNING;
  const isCompleted = task.status === TASK_STATUS.COMPLETED;

  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning || !task.started_at) return;

    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning, task.started_at]);

  const elapsed =
    isRunning && task.started_at
      ? (task.actual_seconds || 0) + Math.floor((now - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;

  return (
    <div className="task-card-item bg-background-secondary hover:bg-background-tertiary group relative flex flex-col gap-4 overflow-hidden rounded-xl p-5 transition">
      {/* Project color indicator */}
      {project && (
        <div
          className="absolute left-0 top-5 bottom-5 w-[3px] rounded-r"
          style={{ backgroundColor: project.color || '#087f8c' }}
        />
      )}
      {/* Main info - full width on mobile */}
      <div className="min-w-0 flex-1 w-full">
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Link
              href={`/tasks/${task.id}`}
              className={`w-full break-words font-semibold transition hover:text-primary min-w-0 md:w-auto ${
                isCompleted ? 'text-text-muted line-through hover:text-primary' : 'text-white'
              }`}>
              {task.name}
            </Link>
            {task.subtask_count > 0 && (
              <span className="text-text-muted flex items-center gap-1 text-xs">
                <CheckCheck size={12} />
                {task.subtask_completed_count}/{task.subtask_count}
              </span>
            )}
          </div>
          {tags && tags.length > 0 && (
            <div className="flex w-fit flex-wrap gap-2 md:gap-3">
              {tags.slice(0, 3).map((tag) => (
                <span
                  key={tag.id}
                  className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: `${tag.color || '#6b7280'}20`,
                    color: tag.color || '#6b7280',
                  }}>
                  {tag.name}
                </span>
              ))}
              {tags.length > 3 && (
                <span className="text-text-muted shrink-0 text-xs">+{tags.length - 3}</span>
              )}
            </div>
          )}
        </div>
        {/* Meta + Actions: stacked on mobile (actions left), same row on large (actions right) */}
        <div className="text-text-muted mt-2 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span className={`shrink-0 font-medium capitalize ${priorityTextColors[priorityName]}`}>
              Priority: {priorityName}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <Clock size={12} />
              Est: {minutesToDisplay(task.estimated_minutes)}
            </span>
            {task.due_date && (
              <span className="shrink-0">
                Due{' '}
                {new Date(task.due_date).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
            {elapsed > 0 && <span>Elapsed: {secondsToDisplay(elapsed)}</span>}
            {isRunning && (
              <span className="flex items-center gap-1 text-primary">
                <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                Running
              </span>
            )}
          </div>
          <div className="flex w-full shrink-0 items-center justify-start gap-1 md:w-auto md:justify-end">
            <Link
              href={`/tasks/${task.id}/edit`}
              title="Edit task"
              aria-label={`Edit task: ${task.name}`}
              className="text-text-muted hover:text-primary flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5">
              <Pencil size={14} />
              Edit
            </Link>
            {!isCompleted ? (
              <>
                {isRunning ? (
                  <button
                    onClick={() => onPause(task.id)}
                    title="Pause"
                    className="text-text-muted hover:text-warning flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5">
                    <Pause size={14} />
                    Pause
                  </button>
                ) : (
                  <button
                    onClick={() => onStart(task.id)}
                    title="Start"
                    className="text-text-muted hover:text-primary flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5">
                    <Play size={14} />
                    Start
                  </button>
                )}
                <button
                  onClick={() => onComplete(task.id)}
                  title="Complete"
                  className="text-text-muted hover:text-success flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5">
                  <Check size={14} />
                  Complete
                </button>
                <button
                  onClick={() => onDelete(task.id)}
                  title="Delete"
                  className="text-text-muted hover:text-danger flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5 hover:text-danger">
                  <Trash2 size={14} />
                  Delete
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onReopen(task.id)}
                  title="Reopen"
                  className="text-text-muted hover:text-primary flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5">
                  <RotateCcw size={14} />
                  Reopen
                </button>
                <button
                  onClick={() => onDelete(task.id)}
                  title="Delete"
                  className="text-text-muted hover:text-danger flex items-center gap-1 rounded-md px-2 py-1 text-xs transition hover:bg-white/5 hover:text-danger">
                  <Trash2 size={14} />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
