# Manage Consolidation Implementation Plan (Ticket 3)

> **For Claude:** Use subagent-driven-development. Can run in parallel with Ticket 2 (independent).

**Goal:** Combine Projects and Tags into a single "Manage" page on web with segment control, matching mobile.

**Architecture:** Create `/(app)/manage/page.tsx` with segment [Projects | Tags]. Move Projects and Tags content into segments. Update sidebar to show Manage instead of Projects and Tags. Redirect `/projects` and `/tags` to `/manage` (with optional query `?segment=projects` or `?segment=tags`).

**Tech Stack:** Next.js App Router, existing Projects and Tags page logic

---

## Task 1: Create Manage page with segments

**Files:**
- Create: `web/app/(app)/manage/page.tsx`
- Modify: `web/components/Sidebar.tsx`

**Requirements:**
- Manage page: segment control [Projects | Tags] at top (match mobile Manage styling).
- Use `searchParams.segment` to set initial segment (projects | tags).
- Render Projects content when segment is projects, Tags content when segment is tags.
- Copy the logic and UI from `projects/page.tsx` and `tags/page.tsx` into the Manage page (or extract into `ProjectsSection` and `TagsSection` components and import).

**Suggested structure:**
```
manage/page.tsx
  - segment state (from searchParams or default 'projects')
  - segment UI (2 buttons)
  - { segment === 'projects' ? <ProjectsSection /> : <TagsSection /> }
```

**Sidebar:** Replace Projects and Tags nav items with single "Manage" item linking to `/manage`.

---

## Task 2: Extract or inline Projects and Tags sections

**Files:**
- Option A: Create `web/components/manage/ProjectsSection.tsx` and `web/components/manage/TagsSection.tsx` (extract from pages)
- Option B: Inline the page content into `manage/page.tsx`

**Requirements:**
- ProjectsSection: same behavior as current `projects/page.tsx` (list, add, edit, archive, delete).
- TagsSection: same behavior as current `tags/page.tsx` (list, add, edit, delete).
- No functional changes — just reorganization.

---

## Task 3: Redirects and cleanup

**Files:**
- Create: `web/app/(app)/projects/page.tsx` → redirect to `/manage?segment=projects`
- Create: `web/app/(app)/tags/page.tsx` → redirect to `/manage?segment=tags`
- Or: delete `projects/page.tsx` and `tags/page.tsx`, add redirects in `next.config.ts` or via a redirect component.

**Requirements:**
- Visiting `/projects` redirects to `/manage?segment=projects`.
- Visiting `/tags` redirects to `/manage?segment=tags`.
- Sidebar only shows Manage. Old routes still work for bookmarks/links.

**Redirect approach:** Create minimal pages that use `redirect()` from `next/navigation`:
```tsx
// projects/page.tsx
import { redirect } from 'next/navigation';
export default function ProjectsRedirect() {
  redirect('/manage?segment=projects');
}
```

---

## Verification

- Sidebar shows: Tasks, Manage, Analytics, Settings (4 items).
- Manage page loads with Projects selected by default (or from query).
- Clicking Tags segment switches to Tags content.
- /projects and /tags redirect correctly.
- All Projects and Tags CRUD operations work as before.
