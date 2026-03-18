'use client';

import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
} from '@shared/validation/taskForm';
import { useCallback, useRef, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { TaskPriority } from '@shared/constants';
import { Project, Tag, TaskInsert } from '@shared/types';
import { ChevronDown, X } from 'lucide-react';
import { ProjectPicker } from './ProjectPicker';
import { TaskFormFields } from './TaskFormFields';
import { useSuggestTask } from '@shared/hooks/useSuggestTask';
import type { SuggestTaskResponse, MinimalSupabaseClient } from '@shared/services/llm/service';

interface AddTaskModalProps {
  supabase: MinimalSupabaseClient;
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds: string[]) => void;
  tags: Tag[];
  projects: Project[];
}

export function AddTaskModal({
  supabase,
  isOpen,
  onClose,
  onAdd,
  tags: initialTags,
  projects,
}: AddTaskModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<number>(TaskPriority.low);
  const [hoursStr, setHoursStr] = useState('0');
  const [minutesStr, setMinutesStr] = useState('30');
  const [secondsStr, setSecondsStr] = useState('0');
  const [tags, setTags] = useState<Tag[]>(initialTags);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [projectId, setProjectId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState<string>('');
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; duration?: string }>({});
  const nameRef = useRef<HTMLInputElement>(null);

  const handleSuggestion = useCallback(
    (s: SuggestTaskResponse) => {
      const hours = Math.floor(s.estimatedMinutes / 60);
      const mins = s.estimatedMinutes % 60;
      setHoursStr(String(hours));
      setMinutesStr(String(mins));
      setSecondsStr('0');

      if (s.suggestedProject) {
        const match = projects.find((p) => p.name === s.suggestedProject);
        if (match) setProjectId(match.id);
      }

      if (s.suggestedTags.length) {
        const matchIds = new Set(
          tags.filter((t) => s.suggestedTags.includes(t.name)).map((t) => t.id)
        );
        setSelectedTagIds(matchIds);
      }
    },
    [tags, projects]
  );

  const {
    suggest,
    isLoading: isSuggesting,
    isRateLimited,
  } = useSuggestTask(supabase, handleSuggestion);

  if (!isOpen) return null;

  return (
    <AddTaskModalContent
      nameRef={nameRef}
      name={name}
      setName={setName}
      description={description}
      setDescription={setDescription}
      priority={priority}
      setPriority={setPriority}
      hoursStr={hoursStr}
      setHoursStr={setHoursStr}
      minutesStr={minutesStr}
      setMinutesStr={setMinutesStr}
      secondsStr={secondsStr}
      setSecondsStr={setSecondsStr}
      tags={tags}
      setTags={setTags}
      selectedTagIds={selectedTagIds}
      setSelectedTagIds={setSelectedTagIds}
      projectId={projectId}
      setProjectId={setProjectId}
      dueDate={dueDate}
      setDueDate={setDueDate}
      recurrenceInterval={recurrenceInterval}
      setRecurrenceInterval={setRecurrenceInterval}
      fieldErrors={fieldErrors}
      setFieldErrors={setFieldErrors}
      onClose={onClose}
      onAdd={onAdd}
      projects={projects}
      suggest={suggest}
      isSuggesting={isSuggesting}
      isRateLimited={isRateLimited}
    />
  );
}

function FocusOnMount({ inputRef }: { inputRef: React.RefObject<HTMLInputElement | null> }) {
  useMountEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  });
  return null;
}

function AddTaskModalContent({
  nameRef,
  name,
  setName,
  description,
  setDescription,
  priority,
  setPriority,
  hoursStr,
  setHoursStr,
  minutesStr,
  setMinutesStr,
  secondsStr,
  setSecondsStr,
  tags,
  setTags,
  selectedTagIds,
  setSelectedTagIds,
  projectId,
  setProjectId,
  dueDate,
  setDueDate,
  recurrenceInterval,
  setRecurrenceInterval,
  fieldErrors,
  setFieldErrors,
  onClose,
  onAdd,
  projects,
  suggest,
  isSuggesting,
  isRateLimited,
}: {
  nameRef: React.RefObject<HTMLInputElement | null>;
  name: string;
  setName: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  priority: number;
  setPriority: (v: number) => void;
  hoursStr: string;
  setHoursStr: (v: string) => void;
  minutesStr: string;
  setMinutesStr: (v: string) => void;
  secondsStr: string;
  setSecondsStr: (v: string) => void;
  tags: Tag[];
  setTags: (v: Tag[]) => void;
  selectedTagIds: Set<string>;
  setSelectedTagIds: (v: Set<string>) => void;
  projectId: string | null;
  setProjectId: (v: string | null) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  recurrenceInterval: RecurrenceInterval | null;
  setRecurrenceInterval: (v: RecurrenceInterval | null) => void;
  fieldErrors: { title?: string; duration?: string };
  setFieldErrors: (v: { title?: string; duration?: string }) => void;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds: string[]) => void;
  projects: Project[];
  suggest: (title: string) => void;
  isSuggesting: boolean;
  isRateLimited: boolean;
}) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const result = addTaskFormSchema.safeParse({
      title: name.trim(),
      description: description.trim() || '',
      hoursStr,
      minutesStr,
      secondsStr,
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
    const estimatedMinutes = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 30);
    onAdd(
      {
        name: result.data.title,
        description: result.data.description || null,
        priority,
        estimated_minutes: estimatedMinutes,
        status: 'pending',
        project_id: projectId,
        due_date: dueDate || null,
        recurrence_interval: recurrenceInterval,
      },
      Array.from(selectedTagIds)
    );
  };

  const totalHours = formStringsToEstimatedMinutes(hoursStr, minutesStr, secondsStr, 30) / 60;
  const isDurationInvalid = totalHours > 10;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  let suggestBtnClass: string;
  if (isSuggesting) {
    suggestBtnClass = 'cursor-default border-primary/30 bg-primary/10 text-primary';
  } else if (name.trim().length < 3 || isRateLimited) {
    suggestBtnClass = 'cursor-not-allowed border-border bg-background text-text-muted opacity-50';
  } else {
    suggestBtnClass = 'border-primary/30 bg-primary/10 text-primary hover:opacity-80';
  }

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
            onClick={onClose}
            aria-label="Close modal"
            className="text-text-secondary rounded-lg p-1 transition hover:text-white focus-visible:ring-2 focus-visible:ring-primary/50">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Title */}
          <div>
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">Title</label>
            <input
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What needs to be done?"
              className="border-border placeholder-text-muted w-full rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
            {fieldErrors.title && <p className="text-danger mt-1 text-sm">{fieldErrors.title}</p>}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => suggest(name.trim())}
                disabled={isSuggesting || name.trim().length < 3 || isRateLimited}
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
                    {(name.trim().length < 3 || isRateLimited) && (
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
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details (optional)"
              rows={2}
              className="border-border placeholder-text-muted w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
            />
          </div>

          {/* Project */}
          <ProjectPicker projects={projects} projectId={projectId} onProjectChange={setProjectId} />

          {/* Due Date */}
          <div>
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">
              Due Date (optional)
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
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
              <select
                id="recurrence"
                value={recurrenceInterval ?? ''}
                onChange={(e) =>
                  setRecurrenceInterval((e.target.value || null) as RecurrenceInterval | null)
                }
                className="border-border placeholder-text-muted w-full appearance-none rounded-lg border bg-background px-3 py-2 pr-8 text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
                <option value="">Does not repeat</option>
                {RECURRENCE_INTERVALS.map((interval) => (
                  <option key={interval} value={interval}>
                    {interval.charAt(0).toUpperCase() + interval.slice(1)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="text-text-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </div>
            {recurrenceInterval && (
              <p className="text-text-muted mt-1.5 text-xs">
                Completing this task will create a new one with the same details and next due date.
              </p>
            )}
          </div>

          <TaskFormFields
            tags={tags}
            selectedTagIds={selectedTagIds}
            onTagsChange={setTags}
            onSelectedTagIdsChange={setSelectedTagIds}
            priority={priority}
            onPriorityChange={setPriority}
            hoursStr={hoursStr}
            onHoursChange={setHoursStr}
            minutesStr={minutesStr}
            onMinutesChange={setMinutesStr}
            secondsStr={secondsStr}
            onSecondsChange={setSecondsStr}
            defaultMinutesPlaceholder="30"
            durationError={fieldErrors.duration}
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
