'use client';

import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  formatRecurrencePattern,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { useProfile } from '@shared/hooks/useProfile';
import { useRef } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { TaskPriority } from '@shared/constants';
import { Project, Tag, TaskInsert } from '@shared/types';
import { ChevronDown, X } from 'lucide-react';
import { ProjectPicker } from './ProjectPicker';
import { TaskFormFields } from './TaskFormFields';
import { WebRecurrencePatternPicker } from './WebRecurrencePatternPicker';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { SuggestTaskResponse, MinimalSupabaseClient } from '@shared/services/llm/service';
import { useState, useCallback } from 'react';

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
    isLoading: isSuggesting,
    isRateLimited,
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
        recurrence_pattern: (data.recurrence_pattern as RecurrencePattern | null | undefined) ?? null,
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
      'selectedTagIds',
      'priority',
    ],
  });
  const recurrencePattern = recurrencePatternRaw as RecurrencePattern | null | undefined;
  const secondsStr = secondsStrRaw ?? '0';
  const selectedTagIds = selectedTagIdsRaw ?? [];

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

        <form onSubmit={onSubmit} className="space-y-5">
          {/* Title */}
          <div>
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">Title</label>
            <input
              {...register('title')}
              ref={(el) => {
                register('title').ref(el);
                (nameRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
              }}
              type="text"
              placeholder="What needs to be done?"
              className="border-border placeholder-text-muted w-full rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            {formState.errors.title && (
              <p className="text-danger mt-1 text-sm">{formState.errors.title.message}</p>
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
                {isSuggesting ? 'Suggesting…' : 'AI Suggest'}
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
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">
              Description
            </label>
            <textarea
              {...register('description')}
              placeholder="Add details (optional)"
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
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">
              Due Date (optional)
            </label>
            <input
              {...register('dueDate')}
              type="date"
              className="border-border placeholder-text-muted w-full rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
          </div>

          {/* Repeats */}
          <div>
            <label
              htmlFor="recurrence"
              className="text-text-secondary mb-1.5 block text-sm font-medium">
              Repeats
            </label>
            <div className="relative">
              <Controller
                control={control}
                name="recurrence_interval"
                render={({ field }) => (
                  <select
                    id="recurrence"
                    value={recurrencePattern ? '' : (field.value ?? '')}
                    onChange={(e) => {
                      field.onChange((e.target.value || null) as RecurrenceInterval | null);
                      setValue('recurrence_pattern', null);
                    }}
                    className="border-border placeholder-text-muted w-full appearance-none rounded-lg border bg-background px-3 py-2 pr-8 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
                    <option value="">Does not repeat</option>
                    {RECURRENCE_INTERVALS.map((interval) => (
                      <option key={interval} value={interval}>
                        {interval.charAt(0).toUpperCase() + interval.slice(1)}
                      </option>
                    ))}
                  </select>
                )}
              />
              <ChevronDown
                size={16}
                className="text-text-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </div>
            {/* Pro advanced patterns */}
            <WebRecurrencePatternPicker
              tier={tier}
              pattern={recurrencePattern ?? null}
              onPatternChange={(p) => {
                setValue('recurrence_pattern', p as RecurrencePattern | null);
                if (p) setValue('recurrence_interval', null);
              }}
            />
            {(recurrenceInterval || recurrencePattern) && (
              <p className="text-text-muted mt-1.5 text-xs">
                Completing this task will create a new one with the same details and next due date.
              </p>
            )}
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
          />

          {/* Submit */}
          <button
            type="submit"
            disabled={isDurationInvalid}
            className="hover:bg-primary-light w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50">
            Create Task
          </button>
        </form>
      </div>
    </div>
  );
}
