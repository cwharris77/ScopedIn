# Tech Debt

- [ ] **[web] `AddTaskModal` and `EditTaskContent` independently fetch tags and projects from Supabase** — `web/components/AddTaskModal.tsx:36`, `web/components/EditTaskContent.tsx:64`
      Both forms fetch tags and projects directly via Supabase queries, duplicating data that's already loaded by `useTags()` and `useProjects()` in the parent page context. Pass them in as props or consume the shared hooks instead.

- [ ] **[web] Project dropdown UI is duplicated between `AddTaskModal` and `EditTaskContent`** — `web/components/AddTaskModal.tsx:147`, `web/components/EditTaskContent.tsx:197`
      ~60 lines of identical project dropdown markup (button, backdrop, list, color dot). Extract to a shared `<ProjectPicker>` component in `web/components/`.

- [ ] **[web] `useViewTask.ts` has `supabase as any` cast for `task_sessions`** — `web/hooks/useViewTask.ts:82`
      A TODO comment notes that types are stale. Run `npm run generate-types` after confirming the `task_sessions` migration is applied, then remove the cast.
