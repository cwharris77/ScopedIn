'use client';

import { createClient } from '@/lib/supabase/client';
import { TASK_FORM_WEB } from '@shared/constants';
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
  parseRecurrencePattern,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useProfile } from '@shared/hooks/useProfile';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { ProjectPicker } from './ProjectPicker';
import { RecurrenceChipGroup } from './RecurrenceChipGroup';
import { TaskFormErrorSummary } from './TaskFormErrorSummary';
import { TaskFormFields } from './TaskFormFields';

type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;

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
  const queryClient = useQueryClient();

  const elapsed = getElapsedSeconds(task);
  const { hours: ah, minutes: am, seconds: as_ } = secondsToHoursMinsSecs(elapsed);

  const { tier } = useProfile();

  const { register, control, handleSubmit, formState, setValue, getValues } =
    useForm<EditTaskFormValues>({
      resolver: zodResolver(editTaskFormSchema),
      defaultValues: {
        title: task.name,
        description: task.description || '',
        hoursStr: String(Math.floor((task.estimated_minutes ?? 0) / 60)),
        minutesStr: String((task.estimated_minutes ?? 0) % 60),
        secondsStr: '0',
        actualHoursStr: String(ah),
        actualMinutesStr: String(am),
        actualSecondsStr: String(as_),
        priority: task.priority ?? 1,
        projectId: task.project_id || null,
        dueDate: task.due_date ? String(task.due_date).slice(0, 10) : '',
        selectedTagIds: tagIds,
        recurrence_interval: parseRecurrenceInterval(task.recurrence_interval),
        recurrence_pattern: parseRecurrencePattern(task.recurrence_pattern),
      },
    });

  const [localTags, setLocalTags] = useState<Tag[]>([]);
  const [saving, setSaving] = useState(false);

  const allTags = useMemo(() => {
    const hookIds = new Set(hookTags.map((t) => t.id));
    return [...hookTags, ...localTags.filter((t) => !hookIds.has(t.id))];
  }, [hookTags, localTags]);

  const [
    hoursStr,
    minutesStr,
    secondsStrRaw,
    recurrenceInterval,
    recurrencePatternRaw,
    dueDate,
    selectedTagIdsRaw,
    priorityValue,
    actualHoursStr,
    actualMinutesStr,
    actualSecondsStr,
    titleValue,
  ] = useWatch({
    control,
    name: [
      'hoursStr',
      'minutesStr',
      'secondsStr',
      'recurrence_interval',
      'recurrence_pattern',
      'dueDate',
      'selectedTagIds',
      'priority',
      'actualHoursStr',
      'actualMinutesStr',
      'actualSecondsStr',
      'title',
    ],
  });
  const recurrencePattern = recurrencePatternRaw as RecurrencePattern | null | undefined;
  const secondsStr = secondsStrRaw ?? '0';
  const selectedTagIds = selectedTagIdsRaw ?? [];

  const dueDateReady = Boolean((dueDate ?? '').trim());

  useMountEffect(() => {
    if (!(getValues('dueDate') ?? '').trim()) {
      setValue('recurrence_interval', null);
      setValue('recurrence_pattern', null);
    }
  });

  const estimated_minutes = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 0);
  const isDurationInvalid = estimated_minutes / 60 > 10;

  const onSubmit = handleSubmit(async (data) => {
    setSaving(true);
    const estMinutes = formStringsToEstimatedMinutes(
      data.hoursStr,
      data.minutesStr,
      data.secondsStr ?? '0',
      0
    );
    const actualSeconds = hoursMinsSecondsToSeconds(
      parseInt(data.actualHoursStr) || 0,
      parseInt(data.actualMinutesStr) || 0,
      parseInt(data.actualSecondsStr ?? '0') || 0
    );

    const updates: Record<string, unknown> = {
      name: data.title,
      description: data.description || null,
      priority: data.priority,
      estimated_minutes: estMinutes,
      actual_seconds: actualSeconds,
      project_id: data.projectId ?? null,
      due_date: data.dueDate ? `${data.dueDate}T12:00:00.000Z` : null,
      recurrence_interval: data.recurrence_interval ?? null,
      recurrence_pattern: (data.recurrence_pattern as RecurrencePattern | null | undefined) ?? null,
    };
    if (task.status === 'running') {
      // Reset started_at so the live timer continues from the user's edited elapsed value.
      // actual_seconds is already set to the user's input above.
      updates.started_at = new Date().toISOString();
    }

    await supabase.from('tasks').update(updates).eq('id', task.id);

    await supabase.from('task_tags').delete().eq('task_id', task.id);
    const tagIdsArr = data.selectedTagIds ?? [];
    if (tagIdsArr.length > 0) {
      await supabase
        .from('task_tags')
        .insert(tagIdsArr.map((tagId) => ({ task_id: task.id, tag_id: tagId })));
    }

    // Invalidate both caches so the view page re-fetches fresh data (correct started_at).
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await queryClient.invalidateQueries({ queryKey: ['taskView', task.id] });

    if (typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0) {
      router.back();
    } else {
      router.push('/');
    }
    router.refresh();
  });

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

      <form
        onSubmit={onSubmit}
        className="bg-background-secondary space-y-8 rounded-xl p-6"
        noValidate>
        <h1 className="pageheader">Edit Task</h1>
        <p className="mb-8 text-xs leading-normal">
          <span className="text-danger font-semibold">{TASK_FORM_WEB.titleRequiredSuffix}</span>
          <span className="text-text-muted"> {TASK_FORM_WEB.requiredLegendRest}</span>
        </p>

        <div>
          <label htmlFor="edit-task-title" className="text-text-secondary mb-1 block text-sm">
            {TASK_FORM_WEB.title}
            <span className="text-danger ml-0.5" aria-hidden="true">
              {TASK_FORM_WEB.titleRequiredSuffix}
            </span>
          </label>
          <input
            {...register('title')}
            id="edit-task-title"
            autoComplete="off"
            aria-required="true"
            aria-invalid={formState.errors.title ? 'true' : 'false'}
            aria-describedby={formState.errors.title ? 'edit-task-title-error' : undefined}
            className="border-border w-full rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {formState.errors.title && (
            <p id="edit-task-title-error" className="text-danger mt-1 text-sm" role="alert">
              {formState.errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="edit-task-description" className="text-text-secondary mb-1 block text-sm">
            {TASK_FORM_WEB.description}
          </label>
          <textarea
            {...register('description')}
            id="edit-task-description"
            placeholder={TASK_FORM_WEB.descriptionPlaceholder}
            rows={3}
            className="border-border w-full resize-none rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
        </div>

        <Controller
          control={control}
          name="projectId"
          render={({ field }) => (
            <ProjectPicker
              projects={projects}
              projectId={field.value ?? null}
              onProjectChange={field.onChange}
            />
          )}
        />

        <div>
          <label htmlFor="edit-task-due-date" className="text-text-secondary mb-1 block text-sm">
            {recurrenceInterval || recurrencePattern
              ? TASK_FORM_WEB.dueDate
              : TASK_FORM_WEB.dueDateOptional}
          </label>
          <Controller
            control={control}
            name="dueDate"
            render={({ field }) => (
              <input
                {...field}
                id="edit-task-due-date"
                type="date"
                aria-required={recurrenceInterval || recurrencePattern ? true : undefined}
                aria-invalid={formState.errors.dueDate ? 'true' : 'false'}
                aria-describedby={formState.errors.dueDate ? 'edit-task-due-date-error' : undefined}
                onChange={(e) => {
                  const v = e.target.value;
                  field.onChange(v);
                  if (!v.trim()) {
                    setValue('recurrence_interval', null);
                    setValue('recurrence_pattern', null);
                  }
                }}
                className="date-input-on-dark border-border w-full rounded-lg border bg-background p-3 text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
              />
            )}
          />
          {dueDate && (
            <button
              type="button"
              onClick={() => {
                setValue('dueDate', '');
                setValue('recurrence_interval', null);
                setValue('recurrence_pattern', null);
              }}
              className="text-text-muted mt-1 text-xs hover:text-white">
              Clear due date
            </button>
          )}
          {formState.errors.dueDate && (
            <p id="edit-task-due-date-error" className="text-danger mt-1 text-sm" role="alert">
              {formState.errors.dueDate.message}
            </p>
          )}
        </div>

        <div>
          <RecurrenceChipGroup
            tier={tier}
            interval={recurrenceInterval ?? null}
            pattern={recurrencePattern ?? null}
            dueDateReady={dueDateReady}
            onIntervalChange={(v) => {
              setValue('recurrence_interval', v);
              setValue('recurrence_pattern', null);
            }}
            onPatternChange={(p) => {
              setValue('recurrence_pattern', p as RecurrencePattern | null);
              if (p) setValue('recurrence_interval', null);
            }}
            labelClassName="text-text-secondary text-sm"
          />
        </div>

        <TaskFormFields
          tags={allTags}
          selectedTagIds={new Set(selectedTagIds)}
          onTagsChange={(updated) =>
            setLocalTags(updated.filter((t) => !hookTags.some((h) => h.id === t.id)))
          }
          onSelectedTagIdsChange={(newSet) => setValue('selectedTagIds', Array.from(newSet))}
          priority={priorityValue ?? 1}
          onPriorityChange={(p) => setValue('priority', p)}
          hoursStr={hoursStr}
          onHoursChange={(v) => setValue('hoursStr', v)}
          minutesStr={minutesStr}
          onMinutesChange={(v) => setValue('minutesStr', v)}
          secondsStr={secondsStr}
          onSecondsChange={(v) => setValue('secondsStr', v)}
          showElapsedTime
          actualHoursStr={actualHoursStr}
          actualMinutesStr={actualMinutesStr}
          actualSecondsStr={actualSecondsStr}
          onActualHoursChange={(v) => setValue('actualHoursStr', v)}
          onActualMinutesChange={(v) => setValue('actualMinutesStr', v)}
          onActualSecondsChange={(v) => setValue('actualSecondsStr', v)}
          durationError={formState.errors.hoursStr?.message}
          estimatedDurationSectionId="edit-task-estimated-duration"
        />

        <TaskFormErrorSummary
          errors={formState.errors}
          isSubmitted={formState.isSubmitted}
          summaryRegionId="edit-task-form-error-summary"
          anchors={{
            title: 'edit-task-title',
            dueDate: 'edit-task-due-date',
            hoursStr: 'edit-task-estimated-duration',
          }}
        />

        <div className="flex gap-3 pt-2 justify-center">
          <button
            type="submit"
            disabled={saving || !titleValue?.trim() || isDurationInvalid}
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
      </form>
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
