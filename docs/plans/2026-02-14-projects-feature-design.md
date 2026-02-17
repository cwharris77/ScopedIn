# Projects Feature Design

**Date:** 2026-02-14
**Status:** Approved
**Scope:** Add project grouping to tasks — CRUD, filtering, visual indicators

## Overview

Users can create colored projects (sprints, courses, client work) and assign tasks to them. Projects appear as filter chips in the task list and as a colored left border on task cards.

## Data Layer

### New hook: `useProjects()`
Mirrors the `useTasks()` pattern with optimistic updates:
- State: `projects`, `loading`, `error`
- CRUD: `fetchProjects()`, `addProject()`, `updateProject()`, `deleteProject()`
- New `ProjectsContext` provider wrapping the hook, added to root layout

### Task integration
The `tasks` table already has an optional `project_id` FK. The generated Supabase types include it. We just start using it in task forms and queries.

## Screens & Navigation

| Screen | Route | Purpose |
|--------|-------|---------|
| Projects list | `(screens)/projects.tsx` | View all projects, create new, tap to edit, swipe to archive/delete |
| Project form | `(modals)/project-form.tsx` | Create/edit project (name + color picker) |

Access via a "Projects" button in the Tasks tab header area.

## Task List Integration

- **FilterBar:** Project filter row — horizontal scroll of project-colored chips, alongside existing category filter
- **TaskCard:** 3px colored left border showing the task's project color (subtle but clear)
- **Add-task modal:** New optional "Project" dropdown picker, styled like PriorityPicker
- **Edit-task screen:** Same project dropdown

## New Components

| Component | Description |
|-----------|-------------|
| `ProjectPicker.tsx` | Dropdown for selecting a project in task forms |
| `ProjectCard.tsx` | Card for the projects list screen |
| `ColorPicker.tsx` | Preset color swatches matching app theme |

## Color Presets

Use the existing theme palette plus a few extras:
- `#087f8c` (primary teal), `#10b981` (green), `#f59e0b` (amber), `#EF4444` (red), `#8b5cf6` (purple), `#ec4899` (pink), `#6b7280` (gray)

## Out of Scope (for now)
- Tags, templates, daily_logs (separate features)
- Project-level analytics
- Drag-and-drop reordering
