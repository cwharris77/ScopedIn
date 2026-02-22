# Web Mobile Styling Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix web mobile styling so the app is usable on phones and small viewports.

**Architecture:** Responsive layout with hamburger menu on mobile, collapsible sidebar overlay, full-width main content, and mobile-friendly modals.

**Tech Stack:** Next.js, Tailwind CSS v4, @scopedin-brand-guidelines

---

## Summary of Changes

### Layout
- **App layout:** Mobile hamburger button; sidebar as overlay drawer on mobile; main content full width (`ml-0`) on mobile, `ml-64` on `md+`
- **Sidebar:** Accepts `isOpen` and `onClose` for mobile; slides in/out with `translate-x`; backdrop when open; close button in header; `md:translate-x-0` keeps it always visible on desktop

### Modals
- **AddTaskModal:** `p-4` on backdrop, `max-h-[85dvh]` for viewport-safe height, responsive padding (`p-4 sm:p-6`)
- **CompletionNotesModal:** Same pattern
- **CalendarView event modal:** Same pattern

### Breakpoints
- `md` (768px) is the threshold for desktop layout (sidebar always visible, main offset)
