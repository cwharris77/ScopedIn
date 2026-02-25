# Calendar Mobile Responsive Refactor Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Decompose `CalendarView.tsx` (700 lines) into focused sub-components and make the calendar view mobile-friendly by hiding the sidebar on small screens and removing the collapse toggle.

**Architecture:** Extract 7 sub-components into `web/app/(app)/tasks/components/calendar/` (colocated with the tasks page since calendar is tasks-page-specific), rewrite `CalendarView` as a thin orchestrator (~120 lines). Sidebar becomes `hidden md:flex` (CSS-only, no JS state). Remove `sidebarOpen` state and toggle button entirely.

**Tech Stack:** Next.js, React, Tailwind CSS v4, TypeScript

---

### Task 1: Create sub-component directory

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/.gitkeep` (just to establish the folder)

**Step 1: Create the directory**

```bash
mkdir -p "web/app/(app)/tasks/components/calendar"
```

**Step 2: Verify**

```bash
ls "web/app/(app)/tasks/components/calendar"
```

---

### Task 2: Extract `CalendarTaskModal`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarTaskModal.tsx`
- Read first: `web/components/CalendarView.tsx:608-697`

**Step 1: Create the component**

Extract the modal JSX (lines 608–697) into a new file. Props needed:

```tsx
'use client';

import {
  DAY_NAMES_FULL,
  getEventColor,
  MONTH_NAMES,
} from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import type { Project } from '@shared/types';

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
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const colorOptions = { mode: colorMode, projectMap };
  const color = getEventColor(event, task, colorOptions);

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
        <div className="mb-4 h-[3px] rounded-sm" style={{ backgroundColor: color }} />
        <div className="space-y-3">
          <div className="flex gap-2">
            <span className="w-[18px] shrink-0 text-sm opacity-55">📅</span>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Date
              </div>
              <div className="text-[13px] text-text-secondary">
                {DAY_NAMES_FULL[event.start.getDay()]},{' '}
                {MONTH_NAMES[event.start.getMonth()]} {event.start.getDate()},{' '}
                {event.start.getFullYear()}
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
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```
Expected: no new errors

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarTaskModal.tsx
git commit -m "refactor: extract CalendarTaskModal sub-component"
```

---

### Task 3: Extract `CalendarDayPanel`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarDayPanel.tsx`
- Read first: `web/components/CalendarView.tsx:370-428`

**Step 1: Create the component**

```tsx
'use client';

import {
  DAY_NAMES_FULL,
  getEventColor,
  getSourceLabel,
  MONTH_NAMES,
} from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { isToday } from 'date-fns';
import type { Project } from '@shared/types';

type SelectedTask = { task: Task; event: CalendarEvent };

type CalendarDayPanelProps = {
  selectedDate: Date;
  selectedTasks: SelectedTask[];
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
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const colorOptions = { mode: colorMode, projectMap };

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
            const est = task.estimated_minutes
              ? minutesToDisplay(task.estimated_minutes)
              : '—';
            const source = getSourceLabel(event.origin);
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => onTaskClick(task, event)}
                className="flex w-full items-start gap-1.5 rounded-lg border border-border bg-background-tertiary p-2 text-left transition hover:border-primary hover:bg-primary/10">
                <span
                  className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getEventColor(event, task, colorOptions) }}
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
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```
Expected: no new errors

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarDayPanel.tsx
git commit -m "refactor: extract CalendarDayPanel sub-component"
```

---

### Task 4: Extract `CalendarMiniMonth`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarMiniMonth.tsx`
- Read first: `web/components/CalendarView.tsx:271-368`

**Step 1: Create the component**

```tsx
'use client';

import { DOW_LABELS, MONTH_NAMES, toDateKey } from '@shared/services/calendar/service';
import type { CalendarEvent } from '@shared/types/calendar';
import { format, isSameDay, isSameMonth, isToday } from 'date-fns';

type CalendarMiniMonthProps = {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  miniDays: Date[];
  eventsByDate: Map<string, CalendarEvent[]>;
  onDaySelect: (d: Date) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
};

export function CalendarMiniMonth({
  viewYear,
  viewMonth,
  selectedDate,
  miniDays,
  eventsByDate,
  onDaySelect,
  onPrevMonth,
  onNextMonth,
}: CalendarMiniMonthProps) {
  return (
    <div className="border-b border-border px-3 pb-2 pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          {MONTH_NAMES[viewMonth].slice(0, 3)} {viewYear}
        </span>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={onPrevMonth}
            className="flex h-[18px] w-[18px] items-center justify-center rounded text-xs text-text-muted transition hover:bg-background-tertiary hover:text-text">
            ‹
          </button>
          <button
            type="button"
            onClick={onNextMonth}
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
              onClick={() => onDaySelect(d)}
              className={`relative mx-auto flex h-[22px] min-w-[22px] flex-row items-center justify-center gap-0.5 rounded-full text-[10px] transition ${
                isOther
                  ? 'text-text-muted opacity-35'
                  : isTodayCell
                    ? 'bg-primary font-semibold text-white'
                    : isSel
                      ? 'bg-primary/25 font-semibold text-primary-light'
                      : 'text-text-secondary hover:bg-background-tertiary hover:text-text'
              } ${
                hasTasks
                  ? 'after:absolute after:bottom-0.5 after:left-1/2 after:h-[3px] after:w-[3px] after:-translate-x-1/2 after:rounded-full after:bg-primary-light'
                  : ''
              } ${isTodayCell && hasTasks ? 'after:bg-white/70' : ''}`}>
              {d.getDate() === 1
                ? `${format(d, 'MMM')} ${format(d, 'd')}`
                : format(d, 'd')}
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarMiniMonth.tsx
git commit -m "refactor: extract CalendarMiniMonth sub-component"
```

---

### Task 5: Extract `CalendarSidebar`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarSidebar.tsx`

This is the layout shell for the sidebar. The key responsive change: `hidden md:flex` instead of conditional width transitions. No collapse toggle on desktop.

**Step 1: Create the component**

```tsx
'use client';

import { CalendarDayPanel } from './CalendarDayPanel';
import { CalendarMiniMonth } from './CalendarMiniMonth';
import type { Task } from '@shared/types';
import type { Project } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';

type SelectedTask = { task: Task; event: CalendarEvent };

type CalendarSidebarProps = {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  miniDays: Date[];
  eventsByDate: Map<string, CalendarEvent[]>;
  selectedTasks: SelectedTask[];
  colorMode: CalendarEventColorMode;
  projects: Project[];
  onDaySelect: (d: Date) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onTaskClick: (task: Task, event: CalendarEvent) => void;
};

export function CalendarSidebar(props: CalendarSidebarProps) {
  const {
    viewYear,
    viewMonth,
    selectedDate,
    miniDays,
    eventsByDate,
    selectedTasks,
    colorMode,
    projects,
    onDaySelect,
    onPrevMonth,
    onNextMonth,
    onTaskClick,
  } = props;

  return (
    <aside className="hidden w-[210px] flex-shrink-0 flex-col border-r border-border bg-background-secondary md:flex">
      <CalendarMiniMonth
        viewYear={viewYear}
        viewMonth={viewMonth}
        selectedDate={selectedDate}
        miniDays={miniDays}
        eventsByDate={eventsByDate}
        onDaySelect={onDaySelect}
        onPrevMonth={onPrevMonth}
        onNextMonth={onNextMonth}
      />
      <CalendarDayPanel
        selectedDate={selectedDate}
        selectedTasks={selectedTasks}
        colorMode={colorMode}
        projects={projects}
        onTaskClick={onTaskClick}
      />
    </aside>
  );
}
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarSidebar.tsx
git commit -m "refactor: extract CalendarSidebar, hidden on mobile via hidden md:flex"
```

---

### Task 6: Extract `CalendarMonthGrid`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarMonthGrid.tsx`
- Read first: `web/components/CalendarView.tsx:434-523`

**Step 1: Create the component**

Mobile responsive changes:
- Show only 1 task pill on mobile (`sm:hidden` on pills 2+), 3 on desktop
- Larger date number touch target on mobile

```tsx
'use client';

import {
  DAY_NAMES_SHORT,
  getEventColor,
} from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { Project } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { format, isSameDay, isSameMonth, isToday } from 'date-fns';

type SelectedTask = { task: Task; event: CalendarEvent };

type CalendarMonthGridProps = {
  viewYear: number;
  viewMonth: number;
  monthDays: Date[];
  selectedDate: Date;
  colorMode: CalendarEventColorMode;
  projects: Project[];
  tasksForDate: (d: Date) => SelectedTask[];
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
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const colorOptions = { mode: colorMode, projectMap };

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
          // On mobile we show 1 pill max, on sm+ we show 3
          const visibleTasks = dayTasks.slice(0, 3);
          const hiddenCount = dayTasks.length > 3 ? dayTasks.length - 3 : 0;
          const mobileHiddenCount = dayTasks.length > 1 ? dayTasks.length - 1 : 0;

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
              className={`flex min-h-0 cursor-pointer flex-col gap-0.5 overflow-hidden border-r border-b border-border p-1 transition hover:bg-primary/5 ${
                isSel ? 'bg-primary/10' : ''
              } ${isOther ? 'opacity-38' : ''}`}>
              <div className="flex shrink-0 flex-row items-center justify-center gap-0.5">
                <span
                  className={`flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1 text-xs font-medium transition sm:px-1.5 ${
                    isToday(d)
                      ? 'bg-primary font-bold text-white'
                      : isSel
                        ? 'font-semibold text-primary-light'
                        : 'text-text-secondary'
                  }`}>
                  {d.getDate() === 1 ? `${format(d, 'MMM')} ${format(d, 'd')}` : format(d, 'd')}
                </span>
              </div>
              {visibleTasks.map(({ task, event }, idx) => {
                const color = getEventColor(event, task, colorOptions);
                const isExternal = event.origin !== 'scopedin';
                return (
                  <div
                    key={task.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTaskClick(task, event);
                    }}
                    className={`flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium transition hover:brightness-125 ${
                      isExternal ? 'border-l-2 border-primary-light' : ''
                    } ${idx > 0 ? 'hidden sm:flex' : ''}`}
                    style={{
                      backgroundColor: `${color}33`,
                      color,
                    }}>
                    <span className="h-1 w-1 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <span className="min-w-0 truncate">{task.name}</span>
                  </div>
                );
              })}
              {/* Mobile: show +N more if >1 task */}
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
              {/* Desktop: show +N more if >3 tasks */}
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
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarMonthGrid.tsx
git commit -m "refactor: extract CalendarMonthGrid with mobile-responsive task pills"
```

---

### Task 7: Extract `CalendarDayView`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarDayView.tsx`
- Read first: `web/components/CalendarView.tsx:525-603`

**Step 1: Create the component**

```tsx
'use client';

import {
  DAY_NAMES_FULL,
  getEventColor,
  getPriorityName,
  getSourceLabel,
  MONTH_NAMES,
} from '@shared/services/calendar/service';
import type { Task } from '@shared/types';
import type { Project } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { minutesToDisplay } from '@shared/utils/time';
import { isToday } from 'date-fns';

type SelectedTask = { task: Task; event: CalendarEvent };

type CalendarDayViewProps = {
  selectedDate: Date;
  selectedTasks: SelectedTask[];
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
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const colorOptions = { mode: colorMode, projectMap };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-border bg-background-secondary px-4 py-3 sm:px-5">
        <div
          className={`text-[28px] font-light leading-none sm:text-[32px] ${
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
              const est = task.estimated_minutes
                ? minutesToDisplay(task.estimated_minutes)
                : '—';
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onTaskClick(task, event)}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background-secondary px-3 py-3 text-left transition hover:border-primary hover:bg-primary/5 sm:px-4">
                  <div
                    className="h-8 min-w-[3px] shrink-0 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 text-[13px] font-medium text-text">{task.name}</div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: `${color}26`, color }}>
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
                  <span className="shrink-0 font-mono text-[11px] text-text-muted">~{est}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarDayView.tsx
git commit -m "refactor: extract CalendarDayView sub-component"
```

---

### Task 8: Extract `CalendarToolbar`

**Files:**
- Create: `web/app/(app)/tasks/components/calendar/CalendarToolbar.tsx`
- Read first: `web/components/CalendarView.tsx:168-260`

Mobile changes:
- Remove the sidebar toggle button entirely (no `sidebarOpen` state)
- Remove the divider after it
- Hide color mode label text on mobile (`hidden sm:inline`)
- Tighten gap on mobile (`gap-1.5 sm:gap-3`)

**Step 1: Create the component**

```tsx
'use client';

import { MONTH_NAMES, DAY_NAMES_FULL } from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import { ChevronDown, ChevronLeft, ChevronRight, Palette } from 'lucide-react';
import { useRef, useState } from 'react';

type CalendarToolbarProps = {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  currentView: 'month' | 'day';
  colorMode: CalendarEventColorMode;
  onColorModeChange?: (mode: CalendarEventColorMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onViewChange: (v: 'month' | 'day') => void;
};

export function CalendarToolbar({
  viewYear,
  viewMonth,
  selectedDate,
  currentView,
  colorMode,
  onColorModeChange,
  onPrev,
  onNext,
  onToday,
  onViewChange,
}: CalendarToolbarProps) {
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const colorPickerRef = useRef<HTMLDivElement>(null);

  const toolbarLabel =
    currentView === 'month'
      ? `${MONTH_NAMES[viewMonth]} ${viewYear}`
      : `${DAY_NAMES_FULL[selectedDate.getDay()]}, ${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}`;

  return (
    <div className="flex flex-shrink-0 items-center gap-1.5 border-b border-border bg-background-secondary px-3 py-2.5 sm:gap-3 sm:px-4">
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onPrev}
          className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
          aria-label="Previous">
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={onToday}
          className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-text-secondary transition hover:border-primary hover:text-primary-light">
          Today
        </button>
        <button
          type="button"
          onClick={onNext}
          className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
          aria-label="Next">
          <ChevronRight size={18} />
        </button>
      </div>
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight text-text sm:text-[15px]">
        {toolbarLabel}
      </span>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {onColorModeChange && (
          <div className="relative" ref={colorPickerRef}>
            <button
              type="button"
              onClick={() => setColorPickerOpen((o) => !o)}
              className="flex items-center gap-1 rounded-lg border border-border bg-background-tertiary px-2 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-background hover:text-text sm:gap-1.5 sm:px-2.5"
              aria-expanded={colorPickerOpen}
              aria-haspopup="listbox"
              aria-label="Event color mode">
              <Palette size={14} />
              <span className="hidden capitalize sm:inline">{colorMode}</span>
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
              onClick={() => onViewChange(v)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition sm:px-3 ${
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
  );
}
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/tasks/components/calendar/CalendarToolbar.tsx
git commit -m "refactor: extract CalendarToolbar, remove sidebar toggle, mobile-responsive"
```

---

### Task 9: Rewrite `CalendarView` as thin orchestrator

**Files:**
- Modify: `web/components/CalendarView.tsx`

Replace the entire file with the orchestrator. All state + memos + handlers stay here. Remove `sidebarOpen` state and `PanelLeft`/`PanelLeftClose` imports.

Note: `CalendarView.tsx` lives in `web/components/` (it IS used across the web app via `TasksCalendarView`), but its sub-components are colocated at `web/app/(app)/tasks/components/calendar/` since they are tasks-page-specific. The import paths from `CalendarView.tsx` must be relative: `../app/(app)/tasks/components/calendar/...`.

**Step 1: Rewrite the file**

```tsx
'use client';

import {
  getEventsForRange,
  getMonthGridRange,
  getTasksForDate,
  groupEventsByDate,
} from '@shared/services/calendar/service';
import type { Project, Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import { addDays, addMonths, eachDayOfInterval, isSameMonth, subDays, subMonths } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import { CalendarDayView } from '../app/(app)/tasks/components/calendar/CalendarDayView';
import { CalendarMonthGrid } from '../app/(app)/tasks/components/calendar/CalendarMonthGrid';
import { CalendarSidebar } from '../app/(app)/tasks/components/calendar/CalendarSidebar';
import { CalendarTaskModal } from '../app/(app)/tasks/components/calendar/CalendarTaskModal';
import { CalendarToolbar } from '../app/(app)/tasks/components/calendar/CalendarToolbar';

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
  const [modalTask, setModalTask] = useState<{ task: Task; event: CalendarEvent } | null>(null);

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
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(d.getFullYear(), d.getMonth(), 1)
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
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(d.getFullYear(), d.getMonth(), 1)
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
      if (!isSameMonth(d, new Date(viewYear, viewMonth, 1))) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
    },
    [viewYear, viewMonth]
  );

  const handleMiniPrevMonth = useCallback(() => {
    const m = viewMonth - 1;
    if (m < 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
      const newMonthStart = new Date(viewYear - 1, 11, 1);
      setSelectedDate(isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear - 1, 11, 1));
    } else {
      setViewMonth(m);
      const newMonthStart = new Date(viewYear, m, 1);
      setSelectedDate(isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear, m, 1));
    }
  }, [viewMonth, viewYear, today]);

  const handleMiniNextMonth = useCallback(() => {
    const m = viewMonth + 1;
    if (m > 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
      const newMonthStart = new Date(viewYear + 1, 0, 1);
      setSelectedDate(isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear + 1, 0, 1));
    } else {
      setViewMonth(m);
      const newMonthStart = new Date(viewYear, m, 1);
      setSelectedDate(isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear, m, 1));
    }
  }, [viewMonth, viewYear, today]);

  const handleTaskClick = useCallback((task: Task, event: CalendarEvent) => {
    setModalTask({ task, event });
  }, []);

  const handleShowMore = useCallback((d: Date) => {
    handleDaySelect(d);
    setCurrentView('day');
  }, [handleDaySelect]);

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

  return (
    <div className="calendar-mockup flex min-h-[calc(100vh-14rem)] flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background">
      <CalendarToolbar
        viewYear={viewYear}
        viewMonth={viewMonth}
        selectedDate={selectedDate}
        currentView={currentView}
        colorMode={colorMode}
        onColorModeChange={onColorModeChange}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        onViewChange={setCurrentView}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <CalendarSidebar
          viewYear={viewYear}
          viewMonth={viewMonth}
          selectedDate={selectedDate}
          miniDays={miniDays}
          eventsByDate={eventsByDate}
          selectedTasks={selectedTasks}
          colorMode={colorMode}
          projects={projects}
          onDaySelect={handleDaySelect}
          onPrevMonth={handleMiniPrevMonth}
          onNextMonth={handleMiniNextMonth}
          onTaskClick={handleTaskClick}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {currentView === 'month' ? (
            <CalendarMonthGrid
              viewYear={viewYear}
              viewMonth={viewMonth}
              monthDays={monthDays}
              selectedDate={selectedDate}
              colorMode={colorMode}
              projects={projects}
              tasksForDate={tasksForDate}
              onDaySelect={handleDaySelect}
              onTaskClick={handleTaskClick}
              onShowMore={handleShowMore}
            />
          ) : (
            <CalendarDayView
              selectedDate={selectedDate}
              selectedTasks={selectedTasks}
              colorMode={colorMode}
              projects={projects}
              onTaskClick={handleTaskClick}
            />
          )}
        </div>
      </div>
      {modalTask && (
        <CalendarTaskModal
          task={modalTask.task}
          event={modalTask.event}
          colorMode={colorMode}
          projects={projects}
          onClose={() => setModalTask(null)}
          onOpenTask={onEventClick ? handleOpenTask : undefined}
        />
      )}
    </div>
  );
}
```

**Step 2: Run typecheck**

```bash
npm run web:typecheck
```
Expected: no errors

**Step 3: Run lint**

```bash
npm run web:lint
```
Expected: no errors

**Step 4: Commit**

```bash
git add web/components/CalendarView.tsx
git commit -m "refactor: rewrite CalendarView as thin orchestrator, remove sidebarOpen state"
```

---

### Task 10: Final verification

**Step 1: Run full typecheck and lint**

```bash
npm run web:typecheck && npm run web:lint
```
Expected: clean

**Step 2: Start dev server and verify manually**

```bash
npm run web:dev
```

Check:
- [ ] Desktop (≥768px): sidebar visible, no toggle button
- [ ] Mobile (<768px): sidebar hidden, full-width calendar grid
- [ ] Toolbar label truncates gracefully on small screens
- [ ] Color mode dropdown shows icon only on mobile, icon+label on sm+
- [ ] Month view task pills: 1 visible on mobile, 3 on desktop
- [ ] "+N more" button shows correctly on both sizes
- [ ] Day view works and is readable on mobile
- [ ] Task modal opens and closes correctly
- [ ] Navigation (prev/next/today) works

**Step 3: Final commit if any fixups needed**

```bash
git add -p
git commit -m "fix: calendar mobile responsive fixups"
```
