'use client';

import { createClient } from '@/lib/supabase/client';
import { TASK_STATUS, TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import { Project, Tag, Task } from '@shared/types';
import { minutesToDisplay, secondsToDisplay } from '@shared/utils';
import { ArrowLeft, Check, Pause, Pencil, Play, RotateCcw, Tag as TagIcon } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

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

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function ViewTaskContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = createClient();

  const [task, setTask] = useState<Task | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchTask = useCallback(async () => {
    const { data: taskData } = await supabase.from('tasks').select('*').eq('id', id).single();
    if (!taskData) {
      setLoading(false);
      return;
    }
    setTask(taskData);

    const [tagsRes, taskTagsRes] = await Promise.all([
      supabase.from('tags').select('*').eq('user_id', taskData.user_id),
      supabase.from('task_tags').select('tag_id').eq('task_id', id),
    ]);

    const tagIdSet = new Set(taskTagsRes.data?.map((tt) => tt.tag_id) || []);
    setTags(tagsRes.data?.filter((t) => tagIdSet.has(t.id)) || []);

    if (taskData.project_id) {
      const { data: proj } = await supabase
        .from('projects')
        .select('*')
        .eq('id', taskData.project_id)
        .single();
      setProject(proj);
    }

    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    queueMicrotask(() => void fetchTask());
  }, [fetchTask]);

  useEffect(() => {
    if (task?.status === TASK_STATUS.RUNNING) {
      intervalRef.current = setInterval(() => setNow(Date.now()), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [task?.status]);

  const handleStart = async () => {
    if (!task) return;
    await supabase
      .from('tasks')
      .update({ status: 'running', started_at: new Date().toISOString() })
      .eq('id', id);
    await fetchTask();
  };

  const handlePause = async () => {
    if (!task) return;
    const elapsed = task.started_at
      ? (task.actual_seconds || 0) +
        Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;
    await supabase
      .from('tasks')
      .update({ status: 'paused', actual_seconds: elapsed, started_at: null })
      .eq('id', id);
    await fetchTask();
  };

  const handleComplete = async () => {
    if (!task) return;
    const elapsed = task.started_at
      ? (task.actual_seconds || 0) +
        Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;
    await supabase
      .from('tasks')
      .update({
        status: 'completed',
        actual_seconds: elapsed,
        started_at: null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', id);
    await fetchTask();
  };

  const handleReopen = async () => {
    if (!task) return;
    await supabase.from('tasks').update({ status: 'pending', completed_at: null }).eq('id', id);
    await fetchTask();
  };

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

  const elapsed =
    isRunning && task.started_at
      ? (task.actual_seconds || 0) + Math.floor((now - new Date(task.started_at).getTime()) / 1000)
      : task.actual_seconds || 0;
  const expectedSeconds = (task.estimated_minutes || 0) * 60;
  const isOver = elapsed > expectedSeconds && expectedSeconds > 0;
  const elapsedColor = isCompleted
    ? isOver
      ? 'text-danger'
      : 'text-success'
    : isRunning
      ? 'text-primary'
      : 'text-text-secondary';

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

        {/* Time */}
        <div>
          <p className="text-text-muted mb-3 text-xs font-black uppercase tracking-widest">Time</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-background rounded-lg p-4 text-center">
              <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
                Elapsed
              </p>
              <p className={`text-xl font-black tabular-nums ${elapsedColor}`}>
                {secondsToDisplay(elapsed)}
              </p>
            </div>
            <div className="bg-background rounded-lg p-4 text-center">
              <p className="text-text-muted mb-1 text-xs font-black uppercase tracking-wider">
                Target
              </p>
              <p className="text-text-secondary text-xl font-black">
                {task.estimated_minutes ? minutesToDisplay(task.estimated_minutes) : '—'}
              </p>
            </div>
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
              <p className="text-text-secondary text-sm font-semibold">
                {formatDate(task.due_date)}
              </p>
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
                onClick={handleComplete}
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
