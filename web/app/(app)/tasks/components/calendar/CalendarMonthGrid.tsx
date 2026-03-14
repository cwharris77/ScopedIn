'use client';

import { DAY_NAMES_SHORT, getEventColor } from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { Project, Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { format, isSameDay, isSameMonth, isToday } from 'date-fns';
import { useMemo } from 'react';

type CalendarMonthGridProps = {
  viewYear: number;
  viewMonth: number;
  monthDays: Date[];
  selectedDate: Date;
  colorMode: CalendarEventColorMode;
  projects: Project[];
  tasksForDate: (d: Date) => { task: Task; event: CalendarEvent }[];
  onDaySelect: (d: Date) => void;
  onTaskClick: (task: Task, event: CalendarEvent) => void;
  onShowMore: (d: Date) => void;
};

export function CalendarMonthGrid({
  viewYear,
  viewMonth,
  monthDays,
  selectedDate,
  colorMode,
  projects,
  tasksForDate,
  onDaySelect,
  onTaskClick,
  onShowMore,
}: CalendarMonthGridProps) {
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  return (
    <>
      <div className="grid grid-cols-7 border-b border-border bg-background-secondary">
        {DAY_NAMES_SHORT.map((d) => (
          <div
            key={d}
            className="py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            {d}
          </div>
        ))}
      </div>
      <div
        className="grid min-h-0 flex-1 gap-0 overflow-hidden"
        style={{
          gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
          gridTemplateRows: `repeat(${Math.ceil(monthDays.length / 7)}, minmax(0, 1fr))`,
        }}>
        {monthDays.map((d) => {
          const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
          const isSel = isSameDay(d, selectedDate);
          const dayTasks = tasksForDate(d);
          const mobileHiddenCount = dayTasks.length > 1 ? dayTasks.length - 1 : 0;
          const hiddenCount = dayTasks.length > 3 ? dayTasks.length - 3 : 0;
          let dayNumClass: string;
          if (isToday(d)) {
            dayNumClass = 'bg-primary font-bold text-white';
          } else if (isSel) {
            dayNumClass = 'font-semibold text-primary-light';
          } else {
            dayNumClass = 'text-text-secondary';
          }
          const cellBase =
            'flex min-h-0 cursor-pointer flex-col gap-0.5 overflow-hidden border-r border-b border-border p-1 transition hover:bg-primary/5';
          const cellClass = `${cellBase} ${isSel ? 'bg-primary/10' : ''} ${isOther ? 'opacity-38' : ''}`;
          const spanBase =
            'flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-medium transition';
          const spanClass = `${spanBase} ${dayNumClass}`;
          return (
            <div
              key={d.toISOString()}
              role="button"
              tabIndex={0}
              onClick={() => onDaySelect(d)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onDaySelect(d);
                }
              }}
              className={cellClass}>
              <div className="flex shrink-0 flex-row items-center justify-center gap-0.5">
                <span className={spanClass}>
                  {d.getDate() === 1 ? `${format(d, 'MMM')} ${format(d, 'd')}` : format(d, 'd')}
                </span>
              </div>
              {dayTasks.slice(0, 3).map(({ task, event }, index) => {
                const color = getEventColor(event, task, colorOptions);
                // isExternal border reserved for source integrations (e.g. calendar sync)
                return (
                  <div
                    key={task.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTaskClick(task, event);
                    }}
                    className={`flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium transition hover:brightness-125 ${index >= 1 ? 'hidden sm:flex' : ''}`}
                    style={{
                      backgroundColor: `${color}33`,
                      color: color,
                    }}>
                    <span
                      className="h-1 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="min-w-0 truncate">{task.name}</span>
                  </div>
                );
              })}
              {mobileHiddenCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowMore(d);
                  }}
                  className="text-left text-[10px] font-semibold text-text-muted hover:text-primary-light sm:hidden">
                  +{mobileHiddenCount} more
                </button>
              )}
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShowMore(d);
                  }}
                  className="hidden text-left text-[10px] font-semibold text-text-muted hover:text-primary-light sm:block">
                  +{hiddenCount} more
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
