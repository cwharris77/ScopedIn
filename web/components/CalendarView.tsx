'use client';

import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  DOW_LABELS,
  getEventColor,
  getEventsForRange,
  getMonthGridRange,
  getPriorityName,
  getSourceLabel,
  getTasksForDate,
  groupEventsByDate,
  MONTH_NAMES,
  toDateKey,
} from '@shared/services/calendar/service';
import type { Project, Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  subDays,
  subMonths,
} from 'date-fns';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  PanelLeftClose,
  Palette,
} from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';

type CalendarViewProps = {
  tasks: Task[];
  projects?: Project[];
  colorMode?: CalendarEventColorMode;
  onColorModeChange?: (mode: CalendarEventColorMode) => void;
  onEventClick?: (event: CalendarEvent) => void;
};

export function CalendarView({
  tasks,
  projects = [],
  colorMode = 'priority',
  onColorModeChange,
  onEventClick,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => new Date(today));
  const [currentView, setCurrentView] = useState<'month' | 'day'>('month');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const [modalTask, setModalTask] = useState<{ task: Task; event: CalendarEvent } | null>(null);

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const colorOptions = useMemo(() => ({ mode: colorMode, projectMap }), [colorMode, projectMap]);

  const rangeStart = useMemo(() => new Date(viewYear, viewMonth - 1, 1), [viewYear, viewMonth]);
  const rangeEnd = useMemo(() => new Date(viewYear, viewMonth + 2, 0), [viewYear, viewMonth]);

  const events = useMemo(
    () => getEventsForRange(tasks, rangeStart, rangeEnd),
    [tasks, rangeStart, rangeEnd]
  );

  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);

  const tasksForDate = useCallback((d: Date) => getTasksForDate(tasks, events, d), [tasks, events]);

  const selectedTasks = useMemo(() => tasksForDate(selectedDate), [tasksForDate, selectedDate]);

  const handlePrev = useCallback(() => {
    if (currentView === 'month') {
      const d = subMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      const newMonthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart)
          ? new Date(today)
          : new Date(d.getFullYear(), d.getMonth(), 1)
      );
    } else {
      const next = subDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate, today]);

  const handleNext = useCallback(() => {
    if (currentView === 'month') {
      const d = addMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      const newMonthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart)
          ? new Date(today)
          : new Date(d.getFullYear(), d.getMonth(), 1)
      );
    } else {
      const next = addDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate, today]);

  const handleToday = useCallback(() => {
    setSelectedDate(new Date(today));
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }, [today]);

  const handleDaySelect = useCallback(
    (d: Date) => {
      setSelectedDate(d);
      const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
      if (isOther) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
    },
    [viewYear, viewMonth]
  );

  const handleTaskClick = useCallback((task: Task, event: CalendarEvent) => {
    setModalTask({ task, event });
  }, []);

  const handleOpenTask = useCallback(() => {
    if (modalTask && onEventClick) {
      onEventClick(modalTask.event);
      setModalTask(null);
    }
  }, [modalTask, onEventClick]);

  const monthDays = useMemo(() => {
    const { start, end } = getMonthGridRange(viewYear, viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewYear, viewMonth]);

  const miniDays = useMemo(() => {
    const { start, end } = getMonthGridRange(viewYear, viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewYear, viewMonth]);

  const toolbarLabel =
    currentView === 'month'
      ? `${MONTH_NAMES[viewMonth]} ${viewYear}`
      : `${DAY_NAMES_FULL[selectedDate.getDay()]}, ${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}`;

  return (
    <div className="calendar-mockup flex min-h-[calc(100vh-14rem)] flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background">
      {/* Toolbar */}
      <div className="flex flex-shrink-0 items-center gap-3 border-b border-border bg-background-secondary px-4 py-2.5">
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
          title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}>
          {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeft size={16} />}
        </button>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrev}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
            aria-label="Previous">
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={handleToday}
            className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-text-secondary transition hover:border-primary hover:text-primary-light">
            Today
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
            aria-label="Next">
            <ChevronRight size={18} />
          </button>
        </div>
        <span className="min-w-0 flex-1 text-[15px] font-semibold tracking-tight text-text">
          {toolbarLabel}
        </span>
        <div className="flex items-center gap-2">
          {onColorModeChange && (
            <div className="relative" ref={colorPickerRef}>
              <button
                type="button"
                onClick={() => setColorPickerOpen((o) => !o)}
                className="flex items-center gap-1.5 rounded-lg border border-border bg-background-tertiary px-2.5 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-background hover:text-text"
                aria-expanded={colorPickerOpen}
                aria-haspopup="listbox"
                aria-label="Event color mode">
                <Palette size={14} />
                <span className="capitalize">{colorMode}</span>
                <ChevronDown size={12} className="text-text-muted" />
              </button>
              {colorPickerOpen && (
                <div
                  className="absolute right-0 top-full z-50 mt-1 min-w-[120px] rounded-lg border border-border bg-background-secondary py-1 shadow-lg"
                  role="listbox">
                  {(['priority', 'project', 'origin'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="option"
                      aria-selected={colorMode === m}
                      onClick={() => {
                        onColorModeChange(m);
                        setColorPickerOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-medium capitalize transition ${
                        colorMode === m
                          ? 'bg-primary/20 text-primary-light'
                          : 'text-text-secondary hover:bg-background-tertiary hover:text-text'
                      }`}>
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="flex rounded-lg border border-border bg-background-tertiary p-0.5">
            {(['month', 'day'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCurrentView(v)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                  currentView === v
                    ? 'bg-primary text-white'
                    : 'text-text-muted hover:text-text-secondary'
                }`}>
                {v === 'month' ? 'Month' : 'Day'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`flex flex-shrink-0 flex-col border-r border-border bg-background-secondary transition-[width] duration-200 ${
            sidebarOpen ? 'w-[210px]' : 'w-0 border-r-0 overflow-hidden'
          }`}>
          {sidebarOpen && (
            <>
              {/* Mini month */}
              <div className="border-b border-border px-3 pb-2 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                    {MONTH_NAMES[viewMonth].slice(0, 3)} {viewYear}
                  </span>
                  <div className="flex gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        const m = viewMonth - 1;
                        if (m < 0) {
                          setViewMonth(11);
                          setViewYear((y) => y - 1);
                          const newMonthStart = new Date(viewYear - 1, 11, 1);
                          setSelectedDate(
                            isSameMonth(today, newMonthStart)
                              ? new Date(today)
                              : new Date(viewYear - 1, 11, 1)
                          );
                        } else {
                          setViewMonth(m);
                          const newMonthStart = new Date(viewYear, m, 1);
                          setSelectedDate(
                            isSameMonth(today, newMonthStart)
                              ? new Date(today)
                              : new Date(viewYear, m, 1)
                          );
                        }
                      }}
                      className="flex h-[18px] w-[18px] items-center justify-center rounded text-xs text-text-muted transition hover:bg-background-tertiary hover:text-text">
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const m = viewMonth + 1;
                        if (m > 11) {
                          setViewMonth(0);
                          setViewYear((y) => y + 1);
                          const newMonthStart = new Date(viewYear + 1, 0, 1);
                          setSelectedDate(
                            isSameMonth(today, newMonthStart)
                              ? new Date(today)
                              : new Date(viewYear + 1, 0, 1)
                          );
                        } else {
                          setViewMonth(m);
                          const newMonthStart = new Date(viewYear, m, 1);
                          setSelectedDate(
                            isSameMonth(today, newMonthStart)
                              ? new Date(today)
                              : new Date(viewYear, m, 1)
                          );
                        }
                      }}
                      className="flex h-[18px] w-[18px] items-center justify-center rounded text-xs text-text-muted transition hover:bg-background-tertiary hover:text-text">
                      ›
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-px">
                  {DOW_LABELS.map((d, i) => (
                    <div
                      key={i}
                      className="pb-0.5 text-center text-[9px] font-semibold uppercase text-text-muted">
                      {d}
                    </div>
                  ))}
                  {miniDays.map((d) => {
                    const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
                    const isSel = isSameDay(d, selectedDate);
                    const isTodayCell = isToday(d);
                    const hasTasks = (eventsByDate.get(toDateKey(d)) ?? []).length > 0;
                    return (
                      <button
                        key={d.toISOString()}
                        type="button"
                        onClick={() => handleDaySelect(d)}
                        className={`relative mx-auto flex h-[22px] min-w-[22px] flex-row items-center justify-center gap-0.5 rounded-full text-[10px] transition ${
                          isOther
                            ? 'text-text-muted opacity-35'
                            : isTodayCell
                              ? 'bg-primary font-semibold text-white'
                              : isSel
                                ? 'bg-primary/25 font-semibold text-primary-light'
                                : 'text-text-secondary hover:bg-background-tertiary hover:text-text'
                        } ${hasTasks ? 'after:absolute after:bottom-0.5 after:left-1/2 after:h-[3px] after:w-[3px] after:-translate-x-1/2 after:rounded-full after:bg-primary-light' : ''} ${
                          isTodayCell && hasTasks ? 'after:bg-white/70' : ''
                        }`}>
                        {d.getDate() === 1
                          ? `${format(d, 'MMM')} ${format(d, 'd')}`
                          : format(d, 'd')}
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* Day panel */}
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
                      const est = task.estimated_minutes
                        ? minutesToDisplay(task.estimated_minutes)
                        : '—';
                      const source = getSourceLabel(event.origin);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => handleTaskClick(task, event)}
                          className="flex w-full items-start gap-1.5 rounded-lg border border-border bg-background-tertiary p-2 text-left transition hover:border-primary hover:bg-primary/10">
                          <span
                            className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: getEventColor(event, task, colorOptions),
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-medium text-text">
                              {task.name}
                            </div>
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
            </>
          )}
        </aside>

        {/* Calendar area */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {currentView === 'month' ? (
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
                  return (
                    <div
                      key={d.toISOString()}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleDaySelect(d)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleDaySelect(d);
                        }
                      }}
                      className={`flex min-h-0 cursor-pointer flex-col gap-0.5 overflow-hidden border-r border-b border-border p-1 transition hover:bg-primary/5 ${
                        isSel ? 'bg-primary/10' : ''
                      } ${isOther ? 'opacity-38' : ''}`}>
                      <div className="flex shrink-0 flex-row items-center justify-center gap-0.5">
                        <span
                          className={`flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-medium transition ${
                            isToday(d)
                              ? 'bg-primary font-bold text-white'
                              : isSel
                                ? 'font-semibold text-primary-light'
                                : 'text-text-secondary'
                          }`}>
                          {d.getDate() === 1
                            ? `${format(d, 'MMM')} ${format(d, 'd')}`
                            : format(d, 'd')}
                        </span>
                      </div>
                      {dayTasks.slice(0, 3).map(({ task, event }) => {
                        const color = getEventColor(event, task, colorOptions);
                        const isExternal = event.origin !== 'scopedin';
                        return (
                          <div
                            key={task.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTaskClick(task, event);
                            }}
                            className={`flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium transition hover:brightness-125 ${
                              isExternal ? 'border-l-2 border-primary-light' : ''
                            }`}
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
                      {dayTasks.length > 3 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDaySelect(d);
                            setCurrentView('day');
                          }}
                          className="text-left text-[10px] font-semibold text-text-muted hover:text-primary-light">
                          +{dayTasks.length - 3} more
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-border bg-background-secondary px-5 py-3">
                <div
                  className={`text-[32px] font-light leading-none ${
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
              <div className="flex-1 overflow-y-auto p-4">
                {selectedTasks.length === 0 ? (
                  <p className="py-10 text-center text-sm text-text-muted">No tasks scheduled.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {selectedTasks.map(({ task, event }) => {
                      const color = getEventColor(event, task, colorOptions);
                      const source = getSourceLabel(event.origin);
                      const est = task.estimated_minutes
                        ? minutesToDisplay(task.estimated_minutes)
                        : '—';
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => handleTaskClick(task, event)}
                          className="flex items-center gap-3 rounded-xl border border-border bg-background-secondary px-4 py-3 text-left transition hover:border-primary hover:bg-primary/5">
                          <div
                            className="h-8 min-w-[3px] shrink-0 rounded-sm"
                            style={{ backgroundColor: color }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="mb-1 text-[13px] font-medium text-text">
                              {task.name}
                            </div>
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
                          <span className="font-mono text-[11px] text-text-muted shrink-0">
                            ~{est}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {modalTask && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setModalTask(null)}
          role="presentation">
          <div
            className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-background-secondary p-4 shadow-xl sm:p-5"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal
            aria-labelledby="modal-title">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id="modal-title" className="text-[17px] font-bold leading-snug text-text">
                {modalTask.task.name}
              </h2>
              <button
                type="button"
                onClick={() => setModalTask(null)}
                className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border border-border bg-background-tertiary text-text-muted transition hover:border-primary hover:text-text"
                aria-label="Close">
                ×
              </button>
            </div>
            <div
              className="mb-4 h-[3px] rounded-sm"
              style={{
                backgroundColor: getEventColor(modalTask.event, modalTask.task, colorOptions),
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
                    {DAY_NAMES_FULL[modalTask.event.start.getDay()]},{' '}
                    {MONTH_NAMES[modalTask.event.start.getMonth()]}{' '}
                    {modalTask.event.start.getDate()}, {modalTask.event.start.getFullYear()}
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
                    {modalTask.task.estimated_minutes
                      ? minutesToDisplay(modalTask.task.estimated_minutes)
                      : '—'}
                  </div>
                </div>
              </div>
              {modalTask.task.description && (
                <div className="flex gap-2">
                  <span className="w-[18px] shrink-0 text-sm opacity-55">📝</span>
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                      Notes
                    </div>
                    <div className="text-[13px] text-text-secondary">
                      {modalTask.task.description}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setModalTask(null)}
                className="flex-1 rounded-lg border border-border bg-background-tertiary px-4 py-2 text-[13px] font-semibold text-text-secondary transition hover:border-primary hover:text-text">
                Close
              </button>
              {onEventClick && (
                <button
                  type="button"
                  onClick={handleOpenTask}
                  className="flex-1 rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-primary-light">
                  Open Task
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
