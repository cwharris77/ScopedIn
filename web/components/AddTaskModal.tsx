'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { TASK_FORM_WEB, TaskPriority } from '@shared/constants';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useProfile } from '@shared/hooks/useProfile';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { MinimalSupabaseClient, SuggestTaskResponse } from '@shared/services/llm/service';
import { Project, Tag, TaskInsert } from '@shared/types';
import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { ProjectPicker } from './ProjectPicker';
import { RecurrenceChipGroup } from './RecurrenceChipGroup';
import { TaskFormErrorSummary } from './TaskFormErrorSummary';
import { TaskFormFields } from './TaskFormFields';

type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;

interface AddTaskModalProps {
  supabase: MinimalSupabaseClient;
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds: string[]) => void;
  tags: Tag[];
  projects: Project[];
}

function FocusOnMount({ inputRef }: { inputRef: React.RefObject<HTMLInputElement | null> }) {
  useMountEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  });
  return null;
}

export function AddTaskModal({
  supabase,
  isOpen,
  onClose,
  onAdd,
  tags: initialTags,
  projects,
}: AddTaskModalProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [tags, setTags] = useState<Tag[]>(initialTags);

  const { register, control, handleSubmit, formState, setValue, reset } =
    useForm<AddTaskFormValues>({
      resolver: zodResolver(addTaskFormSchema),
      defaultValues: {
        title: '',
        description: '',
        hoursStr: '0',
        minutesStr: '30',
        secondsStr: '0',
        priority: TaskPriority.low,
        projectId: null,
        dueDate: '',
        selectedTagIds: [],
        recurrence_interval: null,
        recurrence_pattern: null,
      },
    });

  const { tier } = useProfile();

  const handleSuggestion = useCallback(
    (s: SuggestTaskResponse) => {
      const hours = Math.floor(s.estimatedMinutes / 60);
      const mins = s.estimatedMinutes % 60;
      setValue('hoursStr', String(hours));
      setValue('minutesStr', String(mins));
      setValue('secondsStr', '0');

      if (s.suggestedProject) {
        const match = projects.find((p) => p.name === s.suggestedProject);
        if (match) setValue('projectId', match.id);
      }

      if (s.suggestedTags.length) {
        const ids = tags.filter((t) => s.suggestedTags.includes(t.name)).map((t) => t.id);
        setValue('selectedTagIds', ids);
      }
    },
    [setValue, tags, projects]
  );

  const {
    suggest,
    suggestOnTitle,
    isLoading: isSuggesting,
    isRateLimited,
    lastConfidence,
  } = useSuggestTask(supabase, handleSuggestion);

  const handleClose = () => {
    reset();
    onClose();
  };

  const onSubmit = handleSubmit((data) => {
    const estimatedMinutes = formStringsToEstimatedMinutes(
      data.hoursStr,
      data.minutesStr,
      data.secondsStr ?? '0',
      30
    );
    onAdd(
      {
        name: data.title,
        description: data.description || null,
        priority: data.priority ?? TaskPriority.low,
        estimated_minutes: estimatedMinutes,
        status: 'pending',
        project_id: data.projectId ?? null,
        due_date: data.dueDate || null,
        recurrence_interval: data.recurrence_interval ?? null,
        recurrence_pattern:
          (data.recurrence_pattern as RecurrencePattern | null | undefined) ?? null,
      },
      data.selectedTagIds ?? []
    );
    reset();
  });

  const [
    titleValue,
    hoursStr,
    minutesStr,
    secondsStrRaw,
    recurrenceInterval,
    recurrencePatternRaw,
    dueDate,
    selectedTagIdsRaw,
    priorityValue,
  ] = useWatch({
    control,
    name: [
      'title',
      'hoursStr',
      'minutesStr',
      'secondsStr',
      'recurrence_interval',
      'recurrence_pattern',
      'dueDate',
      'selectedTagIds',
      'priority',
    ],
  });
  const recurrencePattern = recurrencePatternRaw as RecurrencePattern | null | undefined;
  const secondsStr = secondsStrRaw ?? '0';
  const selectedTagIds = selectedTagIdsRaw ?? [];

  const dueDateReady = Boolean((dueDate ?? '').trim());

  if (!isOpen) return null;

  const totalHours = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 30) / 60;
  const isDurationInvalid = totalHours > 10;

  const isDisabled = isSuggesting || titleValue.trim().length < 3 || isRateLimited;

  let suggestBtnClass: string;
  if (isSuggesting) {
    suggestBtnClass = 'cursor-default border-primary/30 bg-primary/10 text-primary';
  } else if (isDisabled) {
    suggestBtnClass = 'cursor-not-allowed border-border bg-background text-text-muted opacity-50';
  } else {
    suggestBtnClass = 'border-primary/30 bg-primary/10 text-primary hover:opacity-80';
  }

  let suggestButtonLabel: string;
  if (isSuggesting) {
    suggestButtonLabel = 'Suggesting…';
  } else if (lastConfidence) {
    suggestButtonLabel = 'Re-suggest';
  } else {
    suggestButtonLabel = 'AI Suggest';
  }

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={handleBackdropClick}>
      <FocusOnMount inputRef={nameRef} />
      <div className="bg-background-secondary scrollbar-hide w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl p-5 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Add Task</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="text-text-secondary rounded-lg p-1 transition hover:text-white focus-visible:ring-2 focus-visible:ring-primary/50">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <p className="mb-8 text-xs leading-normal">
            <span className="text-danger font-semibold">{TASK_FORM_WEB.titleRequiredSuffix}</span>
            <span className="text-text-muted"> {TASK_FORM_WEB.requiredLegendRest}</span>
          </p>
          {/* Title */}
          <div>
            <label
              htmlFor="add-task-title"
              className="text-text-secondary mb-1.5 block text-sm font-medium">
              {TASK_FORM_WEB.title}
              <span className="text-danger ml-0.5" aria-hidden="true">
                {TASK_FORM_WEB.titleRequiredSuffix}
              </span>
            </label>
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <input
                  id="add-task-title"
                  ref={(el) => {
                    field.ref(el);
                    (nameRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
                  }}
                  value={field.value}
                  onChange={(e) => {
                    field.onChange(e);
                    suggestOnTitle(e.target.value);
                  }}
                  onBlur={field.onBlur}
                  name={field.name}
                  type="text"
                  autoComplete="off"
                  placeholder="What needs to be done?"
                  aria-required="true"
                  aria-invalid={formState.errors.title ? 'true' : 'false'}
                  aria-describedby={formState.errors.title ? 'add-task-title-error' : undefined}
                  className="border-border placeholder-text-muted w-full rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              )}
            />
            {formState.errors.title && (
              <p id="add-task-title-error" className="text-danger mt-1 text-sm" role="alert">
                {formState.errors.title.message}
              </p>
            )}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => suggest(titleValue.trim())}
                disabled={isDisabled}
                className={
                  `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition ` +
                  suggestBtnClass
                }>
                {isSuggesting ? (
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border border-primary/30 border-t-primary" />
                ) : (
                  <span>✦</span>
                )}
                {suggestButtonLabel}
              </button>

              {!isSuggesting && (
                <div className="group relative inline-flex items-center">
                  <span className="flex h-4 w-4 cursor-default items-center justify-center rounded-full border border-border font-serif text-[9px] italic text-text-muted transition group-hover:border-text-secondary group-hover:text-text-secondary">
                    i
                  </span>
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2.5 w-52 -translate-x-1/2 rounded-xl border border-border bg-background-secondary px-3 py-2.5 text-xs leading-relaxed text-text opacity-0 shadow-lg transition group-hover:opacity-100">
                    Uses your task history to suggest an estimate, tags, and project. Fields are
                    editable after.
                    {(titleValue.trim().length < 3 || isRateLimited) && (
                      <>
                        <hr className="my-1.5 border-border" />
                        <span className="text-text-secondary">
                          {isRateLimited
                            ? "You've hit the hourly limit. Try again later."
                            : 'Enter at least 3 characters to enable.'}
                        </span>
                      </>
                    )}
                    <span className="absolute left-1/2 top-full -translate-x-1/2 border-4 border-transparent border-t-border" />
                  </div>
                </div>
              )}

              {lastConfidence && !isSuggesting && (
                <span className="text-xs text-text-muted">
                  AI suggested · {lastConfidence} confidence
                </span>
              )}
              {isSuggesting && (
                <span className="text-xs text-text-muted animate-pulse">AI suggesting…</span>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="add-task-description"
              className="text-text-secondary mb-1.5 block text-sm font-medium">
              {TASK_FORM_WEB.description}
            </label>
            <textarea
              {...register('description')}
              id="add-task-description"
              placeholder={TASK_FORM_WEB.descriptionPlaceholder}
              rows={2}
              className="border-border placeholder-text-muted w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
          </div>

          {/* Project */}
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

          {/* Due Date */}
          <div>
            <label
              htmlFor="add-task-due-date"
              className="text-text-secondary mb-1.5 block text-sm font-medium">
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
                  id="add-task-due-date"
                  type="date"
                  aria-required={recurrenceInterval || recurrencePattern ? true : undefined}
                  aria-invalid={formState.errors.dueDate ? 'true' : 'false'}
                  aria-describedby={
                    formState.errors.dueDate ? 'add-task-due-date-error' : undefined
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    field.onChange(v);
                    if (!v.trim()) {
                      setValue('recurrence_interval', null);
                      setValue('recurrence_pattern', null);
                    }
                  }}
                  className="date-input-on-dark border-border placeholder-text-muted w-full rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              )}
            />
            {formState.errors.dueDate && (
              <p id="add-task-due-date-error" className="text-danger mt-1 text-sm" role="alert">
                {formState.errors.dueDate.message}
              </p>
            )}
          </div>

          {/* Repeats */}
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
            />
          </div>

          <TaskFormFields
            tags={tags}
            selectedTagIds={new Set(selectedTagIds)}
            onTagsChange={setTags}
            onSelectedTagIdsChange={(newSet) => setValue('selectedTagIds', Array.from(newSet))}
            priority={priorityValue ?? TaskPriority.low}
            onPriorityChange={(p) => setValue('priority', p)}
            hoursStr={hoursStr}
            onHoursChange={(v) => setValue('hoursStr', v)}
            minutesStr={minutesStr}
            onMinutesChange={(v) => setValue('minutesStr', v)}
            secondsStr={secondsStr}
            onSecondsChange={(v) => setValue('secondsStr', v)}
            defaultMinutesPlaceholder="30"
            durationError={formState.errors.hoursStr?.message}
            estimatedDurationSectionId="add-task-estimated-duration"
          />

          <TaskFormErrorSummary
            errors={formState.errors}
            isSubmitted={formState.isSubmitted}
            summaryRegionId="add-task-form-error-summary"
            anchors={{
              title: 'add-task-title',
              dueDate: 'add-task-due-date',
              hoursStr: 'add-task-estimated-duration',
            }}
          />

          {/* Submit */}
          <button
            type="submit"
            disabled={isDurationInvalid}
            className="hover:bg-primary-light w-full rounded-lg bg-primary py-2.5 text-lg font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50">
            Create Task
          </button>
        </form>
      </div>
    </div>
  );
}
