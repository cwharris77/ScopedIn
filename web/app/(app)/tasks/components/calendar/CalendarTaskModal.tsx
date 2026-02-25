'use client';

import { DAY_NAMES_FULL, getEventColor, MONTH_NAMES } from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { Project, Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { useMemo } from 'react';

type CalendarTaskModalProps = {
  task: Task;
  event: CalendarEvent;
  colorMode: CalendarEventColorMode;
  projects: Project[];
  onClose: () => void;
  onOpenTask?: () => void;
};

export function CalendarTaskModal({
  task,
  event,
  colorMode,
  projects,
  onClose,
  onOpenTask,
}: CalendarTaskModalProps) {
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="presentation">
      <div
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-background-secondary p-4 shadow-xl sm:p-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
        aria-labelledby="modal-title">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 id="modal-title" className="text-[17px] font-bold leading-snug text-text">
            {task.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border border-border bg-background-tertiary text-text-muted transition hover:border-primary hover:text-text"
            aria-label="Close">
            ×
          </button>
        </div>
        <div
          className="mb-4 h-[3px] rounded-sm"
          style={{
            backgroundColor: getEventColor(event, task, colorOptions),
          }}
        />
        <div className="space-y-3">
          <div className="flex gap-2">
            <span className="w-[18px] shrink-0 text-sm opacity-55">📅</span>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Date
              </div>
              <div className="text-[13px] text-text-secondary">
                {DAY_NAMES_FULL[event.start.getDay()]},{' '}
                {MONTH_NAMES[event.start.getMonth()]}{' '}
                {event.start.getDate()}, {event.start.getFullYear()}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <span className="w-[18px] shrink-0 text-sm opacity-55">⏱</span>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Estimated
              </div>
              <div className="text-[13px] text-text-secondary">
                {task.estimated_minutes ? minutesToDisplay(task.estimated_minutes) : '—'}
              </div>
            </div>
          </div>
          {task.description && (
            <div className="flex gap-2">
              <span className="w-[18px] shrink-0 text-sm opacity-55">📝</span>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                  Notes
                </div>
                <div className="text-[13px] text-text-secondary">{task.description}</div>
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-border bg-background-tertiary px-4 py-2 text-[13px] font-semibold text-text-secondary transition hover:border-primary hover:text-text">
            Close
          </button>
          {onOpenTask && (
            <button
              type="button"
              onClick={onOpenTask}
              className="flex-1 rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-primary-light">
              Open Task
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
