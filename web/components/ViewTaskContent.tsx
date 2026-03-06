'use client';

import { useViewTask } from '@/hooks/useViewTask';
import { TASK_STATUS, TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import {
  formatDueUrgency,
  formatSessionForDisplay,
  getCompletionQualityLabel,
  getTimeEfficiencyStatus,
  getTimeToCompletionStory,
  minutesToDisplay,
  secondsToDisplay,
} from '@shared/utils';
import { ArrowLeft, Check, Pause, Pencil, Play, RotateCcw, Tag as TagIcon } from 'lucide-react';
import { SubtaskList } from '@/app/(app)/tasks/[id]/components/SubtaskList';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-low-priority',
  medium: 'text-medium-priority',
  high: 'text-high-priority',
};

const PRIORITY_BG: Record<string, string> = {
  low: 'bg-low-priority/10',
  medium: 'bg-medium-priority/10',
  high: 'bg-high-priority/10',
};

const DUE_STATUS_CLASSES: Record<string, string> = {
  overdue: 'text-danger',
  soon: 'text-warning',
  today: 'text-success',
  future: 'text-text-secondary',
  none: 'text-text-secondary',
};

const EFFICIENCY_BAR_CLASSES: Record<string, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
};

const EFFICIENCY_TEXT_CLASSES: Record<string, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/**
 * Formats an ISO date string as "Mon D, YYYY" or returns a placeholder when no date is provided.
 *
 * @param iso - The ISO 8601 date string to format, or null/undefined if absent.
 * @returns The formatted date (e.g., "Jan 1, 2023"), or '—' when `iso` is null/undefined.
 */
function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Render the detailed view for a single task, showing its metadata, time/efficiency panel, dates, work log, related project tasks, tags, notes, and action controls.
 *
 * @returns The JSX element for the task detail view
 */
export default function ViewTaskContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const {
    task,
    tags,
    project,
    siblingTasks,
    sessions,
    loading,
    elapsed,
    now,
    handleStart,
    handlePause,
    handleComplete,
    handleReopen,
  } = useViewTask(id);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-text-muted">Loading…</p>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-danger">Task not found</p>
      </div>
    );
  }

  const isRunning = task.status === TASK_STATUS.RUNNING;
  const isCompleted = task.status === TASK_STATUS.COMPLETED;
  const priorityName = TaskPriorityValueName[task.priority as TaskPriorityValue] || 'medium';

  const efficiency = getTimeEfficiencyStatus(elapsed, task.estimated_minutes ?? 0);
  const efficiencyBarWidth = `${Math.round(efficiency.fillRatio * (100 / 1.5))}%`;
  const barColorClass = isRunning ? 'bg-primary' : EFFICIENCY_BAR_CLASSES[efficiency.status];
  const elapsedColorClass = isRunning
    ? 'text-primary'
    : isCompleted
      ? EFFICIENCY_TEXT_CLASSES[efficiency.status]
      : 'text-text-secondary';

  const dueUrgency = formatDueUrgency(task.due_date, isCompleted ? task.completed_at : null);
  const completionQuality = isCompleted
    ? getCompletionQualityLabel(task.actual_seconds || 0, task.estimated_minutes)
    : null;
  const completionStory = isRunning
    ? getTimeToCompletionStory(elapsed, task.estimated_minutes, task.started_at)
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back + Edit header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.back()}
          className="text-text-secondary flex items-center gap-2 transition hover:text-white">
          <ArrowLeft size={20} />
          Back
        </button>
        <Link
          href={`/tasks/${id}/edit`}
          className="flex items-center gap-2 rounded-lg bg-background-secondary px-4 py-2 text-sm font-semibold text-white transition hover:bg-background-tertiary">
          <Pencil size={14} />
          Edit
        </Link>
      </div>

      {/* Main card */}
      <div className="bg-background-secondary rounded-xl p-6 space-y-6">
        {/* Title + status */}
        <div className="flex flex-col gap-3">
          <h1
            className={`text-2xl font-bold leading-tight ${isCompleted ? 'text-text-muted line-through' : 'text-white'}`}>
            {task.name}
          </h1>

          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            {project && (
              <span
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: `${project.color || '#087f8c'}20`,
                  color: project.color || '#087f8c',
                }}>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: project.color || '#087f8c' }}
                />
                {project.name}
              </span>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${PRIORITY_COLORS[priorityName]} ${PRIORITY_BG[priorityName]}`}>
              {priorityName} priority
            </span>
            {task.category && (
              <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold capitalize text-text-muted">
                {task.category}
              </span>
            )}
            {isRunning && (
              <span className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                Running
              </span>
            )}
            {isCompleted && (
              <span className="rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                Completed
              </span>
            )}
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag.id}
                  className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: `${tag.color || '#6b7280'}20`,
                    color: tag.color || '#6b7280',
                  }}>
                  <TagIcon size={10} />
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        {task.description && (
          <div>
            <p className="text-text-muted mb-2 text-xs font-black uppercase tracking-widest">
              Description
            </p>
            <p className="bg-background rounded-lg p-4 text-sm text-text-secondary leading-relaxed">
              {task.description}
            </p>
          </div>
        )}

        {/* Check List */}
        <div>
          <SubtaskList taskId={task.id} />
        </div>

        {/* Time efficiency */}
        <div>
          <p className="text-text-muted mb-3 text-xs font-black uppercase tracking-widest">Time</p>
          <div className="bg-background rounded-lg p-4 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className={`text-2xl font-black tabular-nums ${elapsedColorClass}`}>
                {secondsToDisplay(elapsed)}
              </span>
              <span className="text-text-muted text-sm font-semibold">
                {task.estimated_minutes
                  ? `of ${minutesToDisplay(task.estimated_minutes)} estimate`
                  : 'No estimate'}
              </span>
            </div>
            <div className="relative h-2 overflow-hidden rounded-full bg-background-tertiary border border-border">
              <div
                className={`absolute inset-y-0 left-0 rounded-full transition-all ${barColorClass}`}
                style={{ width: efficiencyBarWidth }}
              />
              {/* 100% marker at 66.7% of bar */}
              <div className="absolute inset-y-0 bg-border" style={{ left: '66.7%', width: 1 }} />
            </div>
            {task.estimated_minutes && task.estimated_minutes > 0 && (
              <p
                className={`text-xs font-bold ${isRunning ? 'text-text-muted' : elapsedColorClass}`}>
                {Math.round((elapsed / (task.estimated_minutes * 60)) * 100)}% of estimate
              </p>
            )}
            {completionStory && (
              <p className="text-text-muted text-xs font-semibold">{completionStory}</p>
            )}
            {completionQuality && (
              <p className="text-text-secondary text-sm font-semibold">{completionQuality}</p>
            )}
          </div>
        </div>

        {/* Dates */}
        <div>
          <p className="text-text-muted mb-3 text-xs font-black uppercase tracking-widest">Dates</p>
          <div className="bg-background divide-border grid grid-cols-2 divide-x rounded-lg">
            <div className="p-4 text-center">
              <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
                Due
              </p>
              {task.due_date ? (
                <p className={`text-sm font-semibold ${DUE_STATUS_CLASSES[dueUrgency.status]}`}>
                  {dueUrgency.text}
                </p>
              ) : (
                <p className="text-text-secondary text-sm font-semibold">—</p>
              )}
            </div>
            <div className="p-4 text-center">
              <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
                Created
              </p>
              <p className="text-text-secondary text-sm font-semibold">
                {formatDate(task.created_at)}
              </p>
            </div>
          </div>
          {isCompleted && task.completed_at && (
            <div className="bg-background mt-2 rounded-lg p-4 text-center">
              <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
                Completed
              </p>
              <p className="text-success text-sm font-semibold">{formatDate(task.completed_at)}</p>
            </div>
          )}
          <div className="bg-background mt-2 rounded-lg p-4 text-center">
            <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
              Last Updated
            </p>
            <p className="text-text-secondary text-sm font-semibold">
              {formatDate(task.updated_at)}
            </p>
          </div>
        </div>

        {/* Work log */}
        {sessions.length > 0 && (
          <div>
            <p className="text-text-muted mb-3 text-xs font-black uppercase tracking-widest">
              Work Log
            </p>
            <div className="bg-background divide-border divide-y rounded-lg overflow-hidden">
              {sessions.map((session) => {
                const isOpen = session.ended_at === null;
                const { duration, label } = formatSessionForDisplay(
                  session.started_at,
                  session.ended_at,
                  now
                );
                return (
                  <div
                    key={session.id}
                    className="flex items-center justify-between px-4 py-3 gap-3">
                    <div>
                      <p className="text-text-secondary text-sm font-semibold">{label}</p>
                      {isOpen && (
                        <p className="text-primary text-xs font-semibold mt-0.5">In progress</p>
                      )}
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums ${isOpen ? 'text-primary' : 'text-text-secondary'}`}>
                      {duration}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Project sibling tasks */}
        {siblingTasks.length > 0 && (
          <div>
            <p className="text-text-muted mb-3 text-xs font-black uppercase tracking-widest">
              Other Tasks in Project
            </p>
            <div className="bg-background divide-border divide-y rounded-lg overflow-hidden">
              {siblingTasks.map((sibling) => {
                const sibStatus = sibling.status as string;
                const statusColor =
                  sibStatus === TASK_STATUS.COMPLETED
                    ? 'text-success bg-success/10'
                    : sibStatus === TASK_STATUS.RUNNING
                      ? 'text-primary bg-primary/10'
                      : 'text-text-muted bg-white/5';
                const statusLabel =
                  sibStatus === TASK_STATUS.COMPLETED
                    ? 'Done'
                    : sibStatus === TASK_STATUS.RUNNING
                      ? 'Running'
                      : sibStatus === TASK_STATUS.PAUSED
                        ? 'Paused'
                        : 'Pending';
                return (
                  <Link
                    key={sibling.id}
                    href={`/tasks/${sibling.id}`}
                    className="flex items-center justify-between px-4 py-3 transition hover:bg-background-tertiary gap-3">
                    <span className="text-text-secondary text-sm font-semibold flex-1 truncate">
                      {sibling.name}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${statusColor}`}>
                      {statusLabel}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Completion notes */}
        {isCompleted && task.completion_notes && (
          <div>
            <p className="text-text-muted mb-2 text-xs font-black uppercase tracking-widest">
              Notes
            </p>
            <p className="bg-background rounded-lg p-4 text-sm text-text-secondary leading-relaxed">
              {task.completion_notes}
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          {!isCompleted ? (
            <>
              {isRunning ? (
                <button
                  onClick={handlePause}
                  className="flex items-center gap-2 rounded-lg bg-warning/10 px-4 py-2 text-sm font-semibold text-warning transition hover:bg-warning/20">
                  <Pause size={16} />
                  Pause
                </button>
              ) : (
                <button
                  onClick={handleStart}
                  className="flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/20">
                  <Play size={16} />
                  Start
                </button>
              )}
              <button
                onClick={() => void handleComplete()}
                className="flex items-center gap-2 rounded-lg bg-success/10 px-4 py-2 text-sm font-semibold text-success transition hover:bg-success/20">
                <Check size={16} />
                Complete
              </button>
            </>
          ) : (
            <button
              onClick={handleReopen}
              className="flex items-center gap-2 rounded-lg bg-background px-4 py-2 text-sm font-semibold text-text-secondary transition hover:text-white">
              <RotateCcw size={16} />
              Reopen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
