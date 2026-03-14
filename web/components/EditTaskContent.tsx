'use client';

import {
  editTaskFormSchema,
  formStringsToEstimatedMinutes,
  parseRecurrenceInterval,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
} from '@shared/validation/taskForm';
import { createClient } from '@/lib/supabase/client';
import { Project, Tag, Task } from '@shared/types';
import {
  getElapsedSeconds,
  hoursMinsSecondsToSeconds,
  secondsToHoursMinsSecs,
} from '@shared/utils/time';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { TaskFormFields } from './TaskFormFields';

export default function EditTaskContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const viewPath = `/tasks/${id}`;
  const supabase = useMemo(() => createClient(), []);

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<number>(1);
  const [hoursStr, setHoursStr] = useState('0');
  const [minutesStr, setMinutesStr] = useState('30');
  const [secondsStr, setSecondsStr] = useState('0');
  const [actualHoursStr, setActualHoursStr] = useState('0');
  const [actualMinutesStr, setActualMinutesStr] = useState('0');
  const [actualSecondsStr, setActualSecondsStr] = useState('0');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<string>('');
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; duration?: string }>({});

  const fetchTask = useCallback(async () => {
    const { data } = await supabase.from('tasks').select('*').eq('id', id).single();
    if (data) {
      setTask(data);
      setName(data.name);
      setDescription(data.description || '');
      setPriority(data.priority);
      setHoursStr(String(Math.floor(data.estimated_minutes / 60)));
      setMinutesStr(String(data.estimated_minutes % 60));
      setSecondsStr('0'); // estimated stored as minutes, no seconds granularity on load
      const elapsed = getElapsedSeconds(data);
      const { hours: ah, minutes: am, seconds: as } = secondsToHoursMinsSecs(elapsed);
      setActualHoursStr(String(ah));
      setActualMinutesStr(String(am));
      setActualSecondsStr(String(as));
      setProjectId(data.project_id || null);
      setDueDate(data.due_date ? String(data.due_date).slice(0, 10) : '');
      setRecurrenceInterval(parseRecurrenceInterval(data.recurrence_interval));

      // Fetch tags and projects
      const [tagsRes, projectsRes] = await Promise.all([
        supabase.from('tags').select('*').eq('user_id', data.user_id).order('name'),
        supabase
          .from('projects')
          .select('*')
          .eq('user_id', data.user_id)
          .eq('archived', false)
          .order('name'),
      ]);
      setAllTags(tagsRes.data || []);
      setProjects(projectsRes.data || []);

      // Fetch current task's tags
      const { data: taskTagsData } = await supabase
        .from('task_tags')
        .select('tag_id')
        .eq('task_id', id);
      setSelectedTagIds(new Set(taskTagsData?.map((tt) => tt.tag_id) || []));
    }
    setLoading(false);
  }, [id, supabase]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async data fetch on mount
    void fetchTask();
  }, [fetchTask]);

  const estimated_minutes = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 0);
  const isDurationInvalid = estimated_minutes / 60 > 10;

  const handleSave = async () => {
    if (!task) return;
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
      updates.started_at = new Date().toISOString();
    }

    await supabase.from('tasks').update(updates).eq('id', task.id);

    // Update tag assignments
    await supabase.from('task_tags').delete().eq('task_id', task.id);
    const tagIds = Array.from(selectedTagIds);
    if (tagIds.length > 0) {
      await supabase
        .from('task_tags')
        .insert(tagIds.map((tagId) => ({ task_id: task.id, tag_id: tagId })));
    }

    router.push(viewPath);
    router.refresh();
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

  return (
    <div className="mx-auto max-w-2xl">
      <button
        type="button"
        onClick={() => {
          if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
            router.back();
          } else {
            router.push(viewPath);
          }
        }}
        className="text-text-secondary mb-6 flex items-center gap-2 transition hover:text-white">
        <ArrowLeft size={20} />
        Back to task
      </button>

      <div className="bg-background-secondary space-y-8 rounded-xl p-6">
        <h1 className="pageheader">Edit Task</h1>

        {/* Title */}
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
          {fieldErrors.title && (
            <p className="text-danger mt-1 text-sm">{fieldErrors.title}</p>
          )}
        </div>

        {/* Description */}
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

        {/* Project */}
        <div className="relative">
          <label className="text-text-secondary mb-1.5 block text-sm">Project</label>
          <button
            type="button"
            onClick={() => setProjectDropdownOpen((o) => !o)}
            className="border-border placeholder-text-muted flex w-full items-center justify-between rounded-lg border bg-background px-3 py-2 text-left text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
            {(() => {
              const selected = projectId ? projects.find((p) => p.id === projectId) : null;
              return selected ? (
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: selected.color || '#6b7280' }}
                  />
                  {selected.name}
                </span>
              ) : (
                <span className="text-text-muted">No project</span>
              );
            })()}
            <ChevronDown size={16} className="text-text-muted shrink-0" />
          </button>
          {projectDropdownOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setProjectDropdownOpen(false)} />
              <div className="border-border bg-background-secondary absolute top-full left-0 right-0 z-50 mt-1 max-h-48 overflow-auto rounded-lg border py-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setProjectId(null);
                    setProjectDropdownOpen(false);
                  }}
                  className={`hover:bg-background-tertiary w-full px-3 py-2 text-left text-sm ${
                    !projectId ? 'bg-background-tertiary text-primary' : 'text-white'
                  }`}>
                  No project
                </button>
                {projects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      setProjectId(project.id);
                      setProjectDropdownOpen(false);
                    }}
                    className={`hover:bg-background-tertiary flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                      projectId === project.id
                        ? 'bg-background-tertiary text-primary'
                        : 'text-white'
                    }`}>
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color || '#6b7280' }}
                    />
                    {project.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Due Date */}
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

        {/* Repeats */}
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
          onTagsChange={setAllTags}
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

        {/* Actions */}
        <div className="flex gap-3 pt-2 justify-center">
          <button
            onClick={handleSave}
            disabled={saving || !name.trim() || isDurationInvalid}
            className="hover:bg-primary-dark rounded-lg bg-primary px-6 py-2.5 font-semibold text-white transition disabled:opacity-50 w-1/3">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
                router.back();
              } else {
                router.push(viewPath);
              }
            }}
            className="border-border text-text-secondary rounded-lg border px-6 py-2.5 transition hover:text-white w-1/3 flex items-center justify-center">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
