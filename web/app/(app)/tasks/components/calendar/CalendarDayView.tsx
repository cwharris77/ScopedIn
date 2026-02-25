'use client';

import {
  DAY_NAMES_FULL,
  getEventColor,
  getPriorityName,
  getSourceLabel,
  MONTH_NAMES,
} from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { Project, Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { isToday } from 'date-fns';
import { useMemo } from 'react';

type CalendarDayViewProps = {
  selectedDate: Date;
  selectedTasks: { task: Task; event: CalendarEvent }[];
  colorMode: CalendarEventColorMode;
  projects: Project[];
  onTaskClick: (task: Task, event: CalendarEvent) => void;
};

export function CalendarDayView({
  selectedDate,
  selectedTasks,
  colorMode,
  projects,
  onTaskClick,
}: CalendarDayViewProps) {
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-border bg-background-secondary px-4 py-3 sm:px-5">
        <div
          className={`text-[28px] sm:text-[32px] font-light leading-none ${
            isToday(selectedDate) ? 'text-primary-light' : 'text-text'
          }`}>
          {isToday(selectedDate) ? (
            <>
              <span className="text-primary-light">
                {MONTH_NAMES[selectedDate.getMonth()]} {selectedDate.getDate()}
              </span>
              , {selectedDate.getFullYear()}
            </>
          ) : (
            `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}, ${selectedDate.getFullYear()}`
          )}
        </div>
        <div className="mt-1 text-xs text-text-muted">
          {DAY_NAMES_FULL[selectedDate.getDay()]}
          {isToday(selectedDate) ? ' — Today' : ''}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3 sm:p-4">
        {selectedTasks.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted">No tasks scheduled.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {selectedTasks.map(({ task, event }) => {
              const color = getEventColor(event, task, colorOptions);
              const source = getSourceLabel(event.origin);
              const est = task.estimated_minutes ? minutesToDisplay(task.estimated_minutes) : '—';
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onTaskClick(task, event)}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background-secondary px-3 py-3 sm:px-4 text-left transition hover:border-primary hover:bg-primary/5">
                  <div
                    className="h-8 min-w-[3px] shrink-0 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-[13px] font-medium text-text">{task.name}</div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${color}26`,
                          color: color,
                        }}>
                        {colorMode === 'priority'
                          ? getPriorityName(task.priority).charAt(0).toUpperCase() +
                            getPriorityName(task.priority).slice(1)
                          : colorMode === 'project' && task.project_id
                            ? 'Project'
                            : (source ?? 'ScopedIn')}
                      </span>
                      {source && (
                        <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary-light">
                          {source}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-text-muted shrink-0">~{est}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
