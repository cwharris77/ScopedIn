# Design: Calendar View Mobile Responsive Refactor

**Date:** 2026-02-24
**Branch:** fix-web-mobile-calendar-styling
**Approach:** A — Sidebar hidden on mobile, always-open on desktop

---

## Problem

`CalendarView.tsx` (700 lines) has two issues:
1. No responsive styling — all sizes hardcoded, unusable on mobile
2. Violates the ~150-line component limit — needs decomposition

---

## Design

### Layout Behavior

| Breakpoint | Sidebar | Toggle Button | Behavior |
|---|---|---|---|
| Mobile (`< md`) | Hidden | Hidden | Full-width calendar grid |
| Desktop (`≥ md`) | Always visible | Removed | 210px sidebar + calendar |

- Remove `sidebarOpen` state entirely
- Remove sidebar toggle button from toolbar
- Sidebar element: `hidden md:flex` (CSS only, no JS state)

### Toolbar on Mobile

The toolbar has: nav buttons + label + color picker + view toggle. On small screens this crowded. Fix:
- Hide color mode label text on mobile, show icon only: `<span className="hidden sm:inline">{colorMode}</span>`
- Keep all controls visible but reduce gaps: `gap-1.5 sm:gap-3`
- Label (`flex-1`) absorbs space naturally

### Month Grid on Mobile

- Day cells are tiny (`p-1`, `text-[10px]` task pills). On mobile with no sidebar, grid has more width — but still needs better touch targets
- Date number buttons: ensure `min-h-[28px] min-w-[28px]` on mobile vs current `h-[22px] min-w-[22px]`
- Task pills: show max 1 pill on mobile (`xs` equivalent), max 3 on desktop — use `hidden sm:flex` on pills 2 and 3
- "+N more" button: show on mobile when any pills are hidden

### Spacing Fixes

- Container min-height: `min-h-[calc(100vh-14rem)] md:min-h-[calc(100vh-14rem)]` — current value fine, but ensure it doesn't overflow on small viewports
- Day view padding: `p-3 md:p-4`
- Modal: already uses `max-w-md`, good on mobile

---

## Decomposition Plan

Current 700-line `CalendarView.tsx` → 8 focused files:

| File | Responsibility | Est. Lines |
|---|---|---|
| `CalendarView.tsx` | Orchestrator — state, handlers, composition | ~120 |
| `CalendarToolbar.tsx` | Top bar: nav, label, color picker, view toggle | ~80 |
| `CalendarSidebar.tsx` | Sidebar shell: `hidden md:flex`, composes MiniMonth + DayPanel | ~25 |
| `CalendarMiniMonth.tsx` | Mini calendar grid with day selection | ~110 |
| `CalendarDayPanel.tsx` | Selected-day date display + task list | ~70 |
| `CalendarMonthGrid.tsx` | 7-col month grid with day cells and task pills | ~100 |
| `CalendarDayView.tsx` | Day view: header + full task list | ~80 |
| `CalendarTaskModal.tsx` | Task detail modal with backdrop | ~90 |

All sub-components live in `web/app/(app)/tasks/components/calendar/`.

---

## Shared State (lifted to CalendarView)

All state stays in `CalendarView` (the orchestrator). Sub-components receive only what they need as props:
- `viewYear`, `viewMonth`, `selectedDate`, `currentView` — navigation state
- `events`, `eventsByDate`, `tasksForDate` — memoized data
- `colorOptions` — color mode + project map
- Callbacks: `onPrev`, `onNext`, `onToday`, `onDaySelect`, `onTaskClick`, `onViewChange`, `onColorModeChange`

No new context or hooks needed — existing `useMemo`/`useCallback` patterns preserved.

---

## Files Changed

- `web/components/CalendarView.tsx` — rewritten as thin orchestrator
- `web/app/(app)/tasks/components/calendar/CalendarToolbar.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarSidebar.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarMiniMonth.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarDayPanel.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarMonthGrid.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarDayView.tsx` — new
- `web/app/(app)/tasks/components/calendar/CalendarTaskModal.tsx` — new
- `.claude/rules/best-practices.md` — added responsive styling rule (done)
