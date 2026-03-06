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
import {
  ArrowLeft,
  Calendar,
  Check,
  Pause,
  Pencil,
  Play,
  RotateCcw,
} from 'lucide-react';
import { SubtaskList } from '@/app/(app)/tasks/[id]/components/SubtaskList';
import { CompletionNotesModal } from '@/components/CompletionNotesModal';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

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

const DUE_STATUS_BG: Record<string, string> = {
  overdue: 'bg-danger/20',
  soon: 'bg-warning/20',
  today: 'bg-success/20',
  future: 'bg-text-secondary/20',
  none: 'bg-text-muted/20',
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
  const [showCompletion, setShowCompletion] = useState(false);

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

  const handleCompletionSubmit = async (notes: string | null): Promise<boolean> => {
    const result = await handleComplete({ completion_notes: notes ?? undefined });
    if (!result || result.error) return false;
    setShowCompletion(false);
    router.push('/', { scroll: false });
    return true;
  };

  const handleBack = () => router.push('/', { scroll: false });

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Back + Edit header */}
      <div className="flex items-center justify-between">
        <button
          onClick={handleBack}
          className="text-text-secondary flex items-center gap-2 transition hover:text-white"
          aria-label="Go back">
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
      <div className="overflow-hidden rounded-xl bg-background-secondary">
        <div className="space-y-5 border-b border-border px-6 pb-5 pt-6">
          {/* Title + priority inline */}
          <div className="flex flex-row items-start gap-3">
            <h1
              className={`min-w-0 flex-1 text-[28px] font-extrabold leading-tight tracking-tight ${
                isCompleted ? 'text-text-muted line-through' : 'text-text'
              }`}>
              {task.name}
            </h1>
            <span
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${PRIORITY_COLORS[priorityName]} ${PRIORITY_BG[priorityName]} border-current/50`}>
              {priorityName} Priority
            </span>
          </div>

          {/* Due date pill — always shown */}
          <div
            className={`flex w-fit items-center gap-1.5 rounded-full px-3 py-2 ${
              task.due_date ? DUE_STATUS_BG[dueUrgency.status] : 'bg-text-muted/20'
            }`}>
            <Calendar
              size={14}
              className={task.due_date ? DUE_STATUS_CLASSES[dueUrgency.status] : 'text-text-muted'}
            />
            <span
              className={`text-sm font-bold ${
                task.due_date ? DUE_STATUS_CLASSES[dueUrgency.status] : 'text-text-muted'
              }`}>
              {task.due_date ? dueUrgency.text : 'No due date'}
            </span>
          </div>
        </div>

        <div className="space-y-5 border-b border-border px-6 py-5">
          {/* Meta row — project, category, running, tags */}
          {(project || task.category || isRunning || tags.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {project && (
                <span
                  className="flex max-w-[140px] items-center gap-1 rounded-full border border-transparent px-2 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: `${project.color || '#087f8c'}20`,
                    color: project.color || '#087f8c',
                  }}>
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: project.color || '#087f8c' }}
                  />
                  <span className="truncate">{project.name}</span>
                </span>
              )}
              {task.category && (
                <span className="rounded-full border border-transparent bg-text-muted/20 px-2 py-1 text-[11px] font-semibold text-text-muted capitalize">
                  {task.category}
                </span>
              )}
              {isRunning && (
                <span className="flex items-center gap-1 rounded-full border border-transparent bg-primary/20 px-2 py-1 text-[11px] font-semibold text-primary">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  Running
                </span>
              )}
              {tags.map((tag) => (
                <span
                  key={tag.id}
                  className="flex max-w-[140px] items-center truncate rounded-full border px-2 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: `${tag.color || '#6b7280'}20`,
                    color: tag.color || '#6b7280',
                    borderColor: `${tag.color || '#6b7280'}50`,
                  }}>
                  {tag.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5 border-b border-border px-6 py-5">
          {/* Description — always shown with placeholder */}
          <div>
            <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
              DESCRIPTION
            </p>
            <p
              className={`rounded-lg border border-border bg-background-tertiary p-4 text-[15px] leading-[22px] ${
                task.description ? 'text-text-secondary' : 'text-text-muted'
              }`}>
              {task.description || 'No description'}
            </p>
          </div>

          {/* Time efficiency */}
          <div>
            <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
              TIME
            </p>
            <div className="rounded-lg border border-border bg-background-tertiary p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className={`text-[28px] font-extrabold tabular-nums ${elapsedColorClass}`}>
                  {secondsToDisplay(elapsed)}
                </span>
                <span className="text-text-muted text-[13px] font-semibold">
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
                <div className="absolute inset-y-0 bg-border" style={{ left: '66.7%', width: 1 }} />
              </div>
              {task.estimated_minutes && task.estimated_minutes > 0 && (
                <p
                  className={`text-[11px] font-bold ${isRunning ? 'text-text-muted' : elapsedColorClass}`}>
                  {Math.round((elapsed / (task.estimated_minutes * 60)) * 100)}% of estimate
                </p>
              )}
              {completionStory && (
                <p className="text-text-muted text-xs font-semibold">{completionStory}</p>
              )}
              {completionQuality && (
                <p className="text-text-secondary text-[13px] font-bold">{completionQuality}</p>
              )}
            </div>
          </div>

          {/* Check List */}
          <div>
            <SubtaskList taskId={task.id} />
          </div>

          {/* Dates — CREATED | LAST UPDATED, then COMPLETED if completed */}
          <div>
            <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
              DATES
            </p>
            <div className="overflow-hidden rounded-lg border border-border bg-background-tertiary">
              <div className="grid grid-cols-2 divide-x divide-border">
                <div className="py-2.5 px-3 text-center">
                  <p className="text-text-muted mb-1 text-[8px] font-bold uppercase tracking-wider">
                    CREATED
                  </p>
                  <p className="text-[13px] font-bold tabular-nums text-text-secondary">
                    {formatDate(task.created_at)}
                  </p>
                </div>
                <div className="py-2.5 px-3 text-center">
                  <p className="text-text-muted mb-1 text-[8px] font-bold uppercase tracking-wider">
                    LAST UPDATED
                  </p>
                  <p className="text-[13px] font-bold tabular-nums text-text-secondary">
                    {formatDate(task.updated_at)}
                  </p>
                </div>
              </div>
              {isCompleted && task.completed_at && (
                <div className="border-t border-border py-2.5 px-3 text-center">
                  <p className="text-text-muted mb-1 text-[8px] font-bold uppercase tracking-wider">
                    COMPLETED
                  </p>
                  <p className="text-[13px] font-bold tabular-nums text-success">
                    {formatDate(task.completed_at)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Completion notes */}
          {isCompleted && task.completion_notes && (
            <div>
              <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
                NOTES
              </p>
              <div className="rounded-lg border border-border bg-background-tertiary p-4">
                <p className="text-[15px] leading-[22px] text-text-secondary">
                  {task.completion_notes}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Work log */}
          {sessions.length > 0 && (
            <div>
              <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
                WORK LOG
              </p>
              <div className="overflow-hidden rounded-lg border border-border bg-background-tertiary">
                {sessions.map((session, index) => {
                  const isOpen = session.ended_at === null;
                  const { duration, label } = formatSessionForDisplay(
                    session.started_at,
                    session.ended_at,
                    now
                  );
                  const isLast = index === sessions.length - 1;
                  return (
                    <div
                      key={session.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 ${
                        !isLast ? 'border-b border-border' : ''
                      }`}>
                      <div>
                        <p className="text-text-secondary text-sm font-semibold">{label}</p>
                        {isOpen && (
                          <p className="text-primary text-xs font-semibold mt-0.5">In progress</p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-bold tabular-nums ${
                          isOpen ? 'text-primary' : 'text-text-secondary'
                        }`}>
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
              <p className="text-text-muted mb-2.5 text-[10px] font-black uppercase tracking-[0.2em]">
                OTHER TASKS IN PROJECT
              </p>
              <div className="overflow-hidden rounded-lg border border-border bg-background-tertiary">
                {siblingTasks.map((sibling, index) => {
                  const sibStatus = sibling.status as string;
                  const statusColor =
                    sibStatus === TASK_STATUS.COMPLETED
                      ? 'text-success bg-success/20'
                      : sibStatus === TASK_STATUS.RUNNING
                        ? 'text-primary bg-primary/20'
                        : 'text-text-muted bg-white/5';
                  const statusLabel =
                    sibStatus === TASK_STATUS.COMPLETED
                      ? 'Done'
                      : sibStatus === TASK_STATUS.RUNNING
                        ? 'Running'
                        : sibStatus === TASK_STATUS.PAUSED
                          ? 'Paused'
                          : 'Pending';
                  const isLast = index === siblingTasks.length - 1;
                  return (
                    <Link
                      key={sibling.id}
                      href={`/tasks/${sibling.id}`}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-background-tertiary ${
                        !isLast ? 'border-b border-border' : ''
                      }`}>
                      <span className="text-text-secondary text-sm font-semibold flex-1 truncate">
                        {sibling.name}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${statusColor}`}>
                        {statusLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap justify-center gap-2 border-t border-border pt-4">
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
                  onClick={() => setShowCompletion(true)}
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

      <CompletionNotesModal
        task={task}
        isOpen={showCompletion}
        onClose={() => setShowCompletion(false)}
        onSubmit={handleCompletionSubmit}
      />
    </div>
  );
}
