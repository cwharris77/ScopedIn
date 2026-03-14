'use client';

import {
  addTaskFormSchema,
  formStringsToEstimatedMinutes,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
} from '@shared/validation/taskForm';
import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { TaskPriority } from '@shared/constants';
import { Project, Tag, TaskInsert } from '@shared/types';
import { ChevronDown, X } from 'lucide-react';
import { TaskFormFields } from './TaskFormFields';

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds: string[]) => void;
}

export function AddTaskModal({ isOpen, onClose, onAdd }: AddTaskModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<number>(TaskPriority.low);
  const [hoursStr, setHoursStr] = useState('0');
  const [minutesStr, setMinutesStr] = useState('30');
  const [secondsStr, setSecondsStr] = useState('0');
  const [tags, setTags] = useState<Tag[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [dueDate, setDueDate] = useState<string>('');
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; duration?: string }>({});
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => nameRef.current?.focus(), 100);
    const fetchData = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const [tagsRes, projectsRes] = await Promise.all([
        supabase.from('tags').select('*').eq('user_id', user.id).order('name'),
        supabase
          .from('projects')
          .select('*')
          .eq('user_id', user.id)
          .eq('archived', false)
          .order('name'),
      ]);
      setTags(tagsRes.data || []);
      setProjects(projectsRes.data || []);
    };
    void fetchData();
    return () => clearTimeout(timer);
  }, []);

  if (!isOpen) return null;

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

  const selectedProject = projectId ? projects.find((p) => p.id === projectId) : null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={handleBackdropClick}>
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
            {fieldErrors.title && (
              <p className="text-danger mt-1 text-sm">{fieldErrors.title}</p>
            )}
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
          <div className="relative">
            <label className="text-text-secondary mb-1.5 block text-sm font-medium">Project</label>
            <button
              type="button"
              onClick={() => setProjectDropdownOpen((o) => !o)}
              className="border-border placeholder-text-muted flex w-full items-center justify-between rounded-lg border bg-background px-3 py-2 text-left text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
              {selectedProject ? (
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: selectedProject.color || '#6b7280' }}
                  />
                  {selectedProject.name}
                </span>
              ) : (
                <span className="text-text-muted">No project</span>
              )}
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
