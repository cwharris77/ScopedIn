'use client';

import { createClient } from '@/lib/supabase/client';
import { useProjects } from '@shared/hooks/useProjects';
import { useTags } from '@shared/hooks/useTags';
import { Tag, Task } from '@shared/types';
import {
  getElapsedSeconds,
  hoursMinsSecondsToSeconds,
  secondsToHoursMinsSecs,
} from '@shared/utils/time';
import {
  editTaskFormSchema,
  formStringsToEstimatedMinutes,
  parseRecurrenceInterval,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
} from '@shared/validation/taskForm';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ProjectPicker } from './ProjectPicker';
import { TaskFormFields } from './TaskFormFields';

const EDIT_TASK_QUERY_KEY = ['editTask'] as const;

interface EditTaskFormProps {
  task: Task;
  tagIds: string[];
  projects: ReturnType<typeof useProjects>['projects'];
  hookTags: ReturnType<typeof useTags>['tags'];
}

function EditTaskForm({ task, tagIds, projects, hookTags }: EditTaskFormProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [name, setName] = useState(task.name);
  const [description, setDescription] = useState(task.description || '');
  const [priority, setPriority] = useState(task.priority ?? 1);
  const [hoursStr, setHoursStr] = useState(String(Math.floor((task.estimated_minutes ?? 0) / 60)));
  const [minutesStr, setMinutesStr] = useState(String((task.estimated_minutes ?? 0) % 60));
  const [secondsStr, setSecondsStr] = useState('0');
  const elapsed = getElapsedSeconds(task);
  const { hours: ah, minutes: am, seconds: as } = secondsToHoursMinsSecs(elapsed);
  const [actualHoursStr, setActualHoursStr] = useState(String(ah));
  const [actualMinutesStr, setActualMinutesStr] = useState(String(am));
  const [actualSecondsStr, setActualSecondsStr] = useState(String(as));
  const [projectId, setProjectId] = useState<string | null>(task.project_id || null);
  const [dueDate, setDueDate] = useState(task.due_date ? String(task.due_date).slice(0, 10) : '');
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(
    parseRecurrenceInterval(task.recurrence_interval)
  );
  const [localTags, setLocalTags] = useState<Tag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set(tagIds));
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; duration?: string }>({});
  const [saving, setSaving] = useState(false);

  const allTags = useMemo(() => {
    const hookIds = new Set(hookTags.map((t) => t.id));
    return [...hookTags, ...localTags.filter((t) => !hookIds.has(t.id))];
  }, [hookTags, localTags]);

  const estimated_minutes = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 0);
  const isDurationInvalid = estimated_minutes / 60 > 10;

  const handleSave = async () => {
    setFieldErrors({});
    const result = editTaskFormSchema.safeParse({
      title: name.trim(),
      description: description || '',
      hoursStr,
      minutesStr,
      secondsStr,
      actualHoursStr,
      actualMinutesStr,
      actualSecondsStr,
      recurrence_interval: recurrenceInterval,
    });
    if (!result.success) {
      const errors: { title?: string; duration?: string } = {};
      for (const issue of result.error.issues) {
        if (issue.path[0] === 'title') errors.title = issue.message;
        else errors.duration = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setSaving(true);
    const actualSeconds = hoursMinsSecondsToSeconds(
      parseInt(actualHoursStr) || 0,
      parseInt(actualMinutesStr) || 0,
      parseInt(actualSecondsStr) || 0
    );

    const updates: Record<string, unknown> = {
      name,
      description: description || null,
      priority,
      estimated_minutes,
      actual_seconds: actualSeconds,
      project_id: projectId,
      due_date: dueDate ? `${dueDate}T12:00:00.000Z` : null,
      recurrence_interval: recurrenceInterval,
    };
    if (task.status === 'running' && task.started_at) {
      const liveElapsed =
        (task.actual_seconds || 0) +
        Math.max(0, Math.floor((Date.now() - new Date(task.started_at).getTime()) / 1000));
      updates.actual_seconds = liveElapsed;
      updates.started_at = new Date().toISOString();
    }

    await supabase.from('tasks').update(updates).eq('id', task.id);

    await supabase.from('task_tags').delete().eq('task_id', task.id);
    const tagIdsArr = Array.from(selectedTagIds);
    if (tagIdsArr.length > 0) {
      await supabase
        .from('task_tags')
        .insert(tagIdsArr.map((tagId) => ({ task_id: task.id, tag_id: tagId })));
    }

    if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
      router.back();
    } else {
      router.push('/');
    }
    router.refresh();
  };

  const goBack = () => {
    if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
      router.back();
    } else {
      router.push('/');
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={goBack}
        className="text-text-secondary mb-6 flex items-center gap-2 transition hover:text-white">
        <ArrowLeft size={20} />
        Back to task
      </button>

      <div className="bg-background-secondary space-y-8 rounded-xl p-6">
        <h1 className="pageheader">Edit Task</h1>

        <div>
          <label htmlFor="edit-task-title" className="text-text-secondary mb-1 block text-sm">
            Title
          </label>
          <input
            id="edit-task-title"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="border-border w-full rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {fieldErrors.title && <p className="text-danger mt-1 text-sm">{fieldErrors.title}</p>}
        </div>

        <div>
          <label htmlFor="edit-task-description" className="text-text-secondary mb-1 block text-sm">
            Description
          </label>
          <textarea
            id="edit-task-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="border-border w-full resize-none rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
        </div>

        <ProjectPicker projects={projects} projectId={projectId} onProjectChange={setProjectId} />

        <div>
          <label className="text-text-secondary mb-1 block text-sm">Due Date (optional)</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="border-border w-full rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {dueDate && (
            <button
              type="button"
              onClick={() => setDueDate('')}
              className="text-text-muted mt-1 text-xs hover:text-white">
              Clear due date
            </button>
          )}
        </div>

        <div>
          <label htmlFor="recurrence" className="text-text-secondary mb-1 block text-sm">
            Repeats
          </label>
          <select
            id="recurrence"
            value={recurrenceInterval ?? ''}
            onChange={(e) => setRecurrenceInterval(parseRecurrenceInterval(e.target.value || null))}
            className="border-border w-full rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
            <option value="">Does not repeat</option>
            {RECURRENCE_INTERVALS.map((interval) => (
              <option key={interval} value={interval}>
                {interval.charAt(0).toUpperCase() + interval.slice(1)}
              </option>
            ))}
          </select>
          {recurrenceInterval && (
            <p className="text-text-muted mt-1.5 text-xs">
              Completing this task will create a new one with the same details and next due date.
            </p>
          )}
        </div>

        <TaskFormFields
          tags={allTags}
          selectedTagIds={selectedTagIds}
          onTagsChange={(updated) =>
            setLocalTags(updated.filter((t) => !hookTags.some((h) => h.id === t.id)))
          }
          onSelectedTagIdsChange={setSelectedTagIds}
          priority={priority}
          onPriorityChange={setPriority}
          hoursStr={hoursStr}
          onHoursChange={setHoursStr}
          minutesStr={minutesStr}
          onMinutesChange={setMinutesStr}
          secondsStr={secondsStr}
          onSecondsChange={setSecondsStr}
          showElapsedTime
          actualHoursStr={actualHoursStr}
          actualMinutesStr={actualMinutesStr}
          actualSecondsStr={actualSecondsStr}
          onActualHoursChange={setActualHoursStr}
          onActualMinutesChange={setActualMinutesStr}
          onActualSecondsChange={setActualSecondsStr}
          durationError={fieldErrors.duration}
        />

        <div className="flex gap-3 pt-2 justify-center">
          <button
            onClick={handleSave}
            disabled={saving || !name.trim() || isDurationInvalid}
            className="hover:bg-primary-dark rounded-lg bg-primary px-6 py-2.5 font-semibold text-white transition disabled:opacity-50 w-1/3">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={goBack}
            className="border-border text-text-secondary rounded-lg border px-6 py-2.5 transition hover:text-white w-1/3 flex items-center justify-center">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function EditTaskContent() {
  const { id } = useParams<{ id: string }>();
  const supabase = useMemo(() => createClient(), []);
  const { projects } = useProjects();
  const { tags: hookTags } = useTags();

  const { data, isPending } = useQuery({
    queryKey: [...EDIT_TASK_QUERY_KEY, id],
    queryFn: async () => {
      const [taskRes, tagsRes] = await Promise.all([
        supabase.from('tasks').select('*').eq('id', id).single(),
        supabase.from('task_tags').select('tag_id').eq('task_id', id),
      ]);
      const task = taskRes.data as Task | null;
      const tagIds = (tagsRes.data ?? []).map((tt) => tt.tag_id);
      return { task, tagIds };
    },
    enabled: !!id && typeof id === 'string',
  });

  if (isPending) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-text-muted">Loading…</p>
      </div>
    );
  }

  if (!data?.task) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-danger">Task not found</p>
      </div>
    );
  }

  return (
    <EditTaskForm
      key={id}
      task={data.task}
      tagIds={data.tagIds}
      projects={projects}
      hookTags={hookTags}
    />
  );
}
