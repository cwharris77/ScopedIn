# React Hook Form Refactor Plan

> **Status:** Draft  
> **Created:** 2026-03-18  
> **Related:** `shared/validation/README.md`, `shared/validation/taskForm.ts`, `.agents/skills/shadcn-ui/SKILL.md`

## Goal

Migrate forms from `useState`-heavy patterns to React Hook Form (RHF) with Zod resolvers. Reduces boilerplate, centralizes validation, improves UX (field-level errors, fewer re-renders), and keeps web and mobile in sync.

## Current State

- **Dependencies:** `react-hook-form` and `@hookform/resolvers` installed on web and mobile; not yet used.
- **Validation:** Shared Zod schemas (`addTaskFormSchema`, `editTaskFormSchema`) exist in `shared/validation/taskForm.ts`.
- **Forms:** All use many `useState` calls and manual `safeParse` at submit.

## Inventory

| Form | Platform | useState count | Schema | Notes |
|------|----------|----------------|--------|-------|
| AddTaskModal | Web | 12 | addTaskFormSchema | AI suggestions via `setValue` |
| EditTaskContent | Web | 18 | editTaskFormSchema | Populated from task |
| add-task | Mobile | 12 | addTaskFormSchema | AI suggestions |
| edit-task | Mobile | 14 | editTaskFormSchema | Populated from task |
| login-form | Web | 4 | — | Simple email/password |
| signup-form | Web | 6 | — | Email, password, confirm |

**Schema coverage:** `addTaskFormSchema` and `editTaskFormSchema` validate title, description, duration strings, recurrence. They do **not** include: `priority`, `projectId`, `dueDate`, `selectedTagIds`. These are handled outside validation today. Options: (a) extend schemas for full form shape, or (b) keep them for submit payload only and use RHF for all fields with a superset schema.

## Strategy

1. **Phase 1:** Extend shared schemas to include optional fields (priority, projectId, dueDate, selectedTagIds) so RHF can manage the full form.
2. **Phase 2:** Migrate web AddTaskModal to RHF.
3. **Phase 3:** Migrate web EditTaskContent to RHF.
4. **Phase 4:** Migrate mobile add-task to RHF.
5. **Phase 5:** Migrate mobile edit-task to RHF.
6. **Phase 6 (optional):** Migrate auth forms (login, signup) for consistency.

## Phase 1: Schema Alignment

**File:** `shared/validation/taskForm.ts`

- Add optional fields to `addTaskFormSchema`: `priority`, `projectId`, `dueDate`, `selectedTagIds`.
- Add same optional fields to `editTaskFormSchema` plus `actualHoursStr`, `actualMinutesStr`, `actualSecondsStr` (already present).
- Ensure `formStringsToEstimatedMinutes` and `formStringsToElapsedSeconds` (or equivalent) remain usable for submit logic.

**Consideration:** `selectedTagIds` is `string[]` or `Set<string>`. RHF typically uses arrays; keep `string[]` for form values, convert to `Set` only when needed for UI (e.g. `has()` checks).

## Phase 2: Web AddTaskModal

**File:** `web/components/AddTaskModal.tsx`

- Replace 12 `useState` calls with `useForm({ resolver: zodResolver(addTaskFormSchema), defaultValues: { ... } })`.
- Use `register` for simple inputs (title, description, hoursStr, minutesStr, secondsStr).
- Use `Controller` for custom components: `ProjectPicker`, `PriorityPicker`, `RecurrencePicker`, `TagChipPicker`, `DatePicker`.
- AI suggestions: call `setValue('hoursStr', ...)`, `setValue('projectId', ...)`, `setValue('selectedTagIds', ...)` in `handleSuggestion`.
- Replace `fieldErrors` with `formState.errors`.
- `TaskFormFields` can accept `control` and `errors` from RHF instead of individual props (or keep as-is and pass through).

**Reset on close:** Call `reset()` when modal closes so next open starts fresh.

## Phase 3: Web EditTaskContent

**File:** `web/components/EditTaskContent.tsx`

- Replace 18 `useState` with `useForm` and `defaultValues` derived from `task`.
- Use `reset(taskValues)` when `task` changes (e.g. from React Query refetch).
- Same pattern as AddTaskModal for `Controller` and `register`.
- Elapsed time fields: `actualHoursStr`, `actualMinutesStr`, `actualSecondsStr` — include in form.

## Phase 4: Mobile add-task

**File:** `mobile/app/(screens)/add-task.tsx`

- React Native `TextInput` requires `Controller` (no `register` for RN).
- Use `control` from `useForm` and wrap each `TextInput` with `Controller`.
- AI suggestions: `setValue` for `expectedHours`, `expectedMins`, `expectedSecs`, `projectId`, `selectedTagIds`.
- Map `formState.errors` to `Alert.alert` or inline error display.
- Keep `isSubmitting` or use `formState.isSubmitting` if available (RHF 7+).

## Phase 5: Mobile edit-task

**File:** `mobile/app/(screens)/edit-task.tsx`

- Same as add-task: `Controller` for all inputs.
- `defaultValues` from task; `reset` when task updates.

## Phase 6: Auth Forms (Optional)

**Files:** `web/app/login/login-form.tsx`, `web/app/signup/signup-form.tsx`

- Create `loginFormSchema` and `signupFormSchema` in `shared/validation/` (or keep in web).
- Migrate to RHF for consistency; lower priority than task forms.

## Technical Notes

### Controller for Custom Components

```tsx
<Controller
  control={control}
  name="projectId"
  render={({ field }) => (
    <ProjectPicker
      value={field.value}
      onChange={field.onChange}
      projects={projects}
    />
  )}
/>
```

### setValue for AI Suggestions

```tsx
const handleSuggestion = useCallback(
  (s: SuggestTaskResponse) => {
    const hours = Math.floor(s.estimatedMinutes / 60);
    const mins = s.estimatedMinutes % 60;
    setValue('hoursStr', String(hours));
    setValue('minutesStr', String(mins));
    setValue('secondsStr', '0');
    if (s.suggestedProject) {
      const match = projects.find((p) => p.name === s.suggestedProject);
      if (match) setValue('projectId', match.id);
    }
    if (s.suggestedTags.length) {
      const ids = tags.filter((t) => s.suggestedTags.includes(t.name)).map((t) => t.id);
      setValue('selectedTagIds', ids);
    }
  },
  [setValue, projects, tags]
);
```

### TaskFormFields Refactor

`TaskFormFields` currently receives many props. Options:

- **A:** Pass `control` and use `Controller` inside TaskFormFields for each field.
- **B:** Keep TaskFormFields as presentational; parent passes `control` and `errors`, and TaskFormFields uses `useFormContext` to read them.

Prefer **A** for clarity: TaskFormFields owns the field bindings.

## Ticket Breakdown

1. **Schema extension** — Add optional fields to addTaskFormSchema and editTaskFormSchema; ensure backward compatibility with existing `safeParse` usage.
2. **Web AddTaskModal** — Migrate to RHF; update TaskFormFields to accept `control` or use `FormProvider` + `useFormContext`.
3. **Web EditTaskContent** — Migrate to RHF; wire reset from task.
4. **Mobile add-task** — Migrate to RHF with Controller for TextInputs and custom pickers.
5. **Mobile edit-task** — Migrate to RHF.
6. **Auth forms (optional)** — Login and signup to RHF.

## Checks Per Ticket

- [ ] `npm run fix-all` passes
- [ ] Unit tests for form components (if any) pass
- [ ] `npm run web:build` succeeds (web changes)
- [ ] `npm run mobile:typecheck` passes (mobile changes)
- [ ] Manual smoke: add task, edit task, AI suggest, validation errors display correctly

## References

- `shared/validation/README.md` — migration notes
- `shared/validation/taskForm.ts` — schemas
- `.agents/skills/shadcn-ui/SKILL.md` — RHF + Zod + Form components
- [React Hook Form docs](https://react-hook-form.com/)
- [@hookform/resolvers zod](https://github.com/react-hook-form/resolvers#zod)
