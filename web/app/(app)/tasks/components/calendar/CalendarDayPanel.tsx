'use client';

import {
  DAY_NAMES_FULL,
  getEventColor,
  getSourceLabel,
  MONTH_NAMES,
} from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { Project, Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { isToday } from 'date-fns';
import { useMemo } from 'react';

type CalendarDayPanelProps = {
  selectedDate: Date;
  selectedTasks: { task: Task; event: CalendarEvent }[];
  colorMode: CalendarEventColorMode;
  projects: Project[];
  onTaskClick: (task: Task, event: CalendarEvent) => void;
};

export function CalendarDayPanel({
  selectedDate,
  selectedTasks,
  colorMode,
  projects,
  onTaskClick,
}: CalendarDayPanelProps) {
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  return (
    <div className="flex-1 overflow-y-auto p-2 pl-2.5">
      <div className="mb-3 flex items-baseline gap-2 px-0.5">
        <span
          className={`text-[34px] font-light leading-none ${
            isToday(selectedDate) ? 'text-primary-light' : 'text-text'
          }`}>
          {selectedDate.getDate()}
        </span>
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
            {DAY_NAMES_FULL[selectedDate.getDay()]}
          </span>
          <span className="text-[10px] text-text-muted">
            {MONTH_NAMES[selectedDate.getMonth()]} {selectedDate.getFullYear()}
          </span>
        </div>
      </div>
      {selectedTasks.length === 0 ? (
        <p className="py-5 text-center text-xs text-text-muted">No tasks</p>
      ) : (
        <div className="space-y-1.5">
          {selectedTasks.map(({ task, event }) => {
            const est = task.estimated_minutes ? minutesToDisplay(task.estimated_minutes) : '—';
            const source = getSourceLabel(event.origin);
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onTaskClick(task, event)}
                className="flex w-full items-start gap-1.5 rounded-lg border border-border bg-background-tertiary p-2 text-left transition hover:border-primary hover:bg-primary/10">
                <span
                  className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: getEventColor(event, task, colorOptions),
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium text-text">{task.name}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] text-text-muted">
                    ~{est}
                    {source && (
                      <span className="rounded bg-primary/20 px-1 py-0.5 text-[9px] font-semibold text-primary-light">
                        {source}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
