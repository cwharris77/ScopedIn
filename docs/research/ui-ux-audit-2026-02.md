# UI/UX Audit — Web Interface Guidelines

> Audit against Vercel Web Interface Guidelines. Date: 2026-02-22.
> Implemented: 2026-02-22 (branch `feat/ui-ux-guidelines-improvements`).

## Summary of Findings

### High Priority — Implemented ✓

| Issue | Location | Fix |
|-------|----------|-----|
| "..." → "…" | Web + mobile | Use proper ellipsis character ✓ |
| Form inputs without labels | login-form, signup-form | Add `<label htmlFor>` ✓ |
| Form autocomplete | login-form, signup-form | Add `autocomplete` attributes ✓ |
| Placeholder "…" | FilterBar, others | End with "…" ✓ |
| focus-visible | Inputs with outline-none | Add focus-visible:ring-2 ✓ |
| aria-label on icon buttons | TasksPageContent, AddTaskModal | Add aria-label ✓ |

### Mobile — Implemented ✓

| Issue | Location | Fix |
|-------|----------|-----|
| accessibilityLabel on TextInputs | Auth (index, sign-up, password), add-task, edit-task, settings | Add accessibilityLabel ✓ |
| autoComplete | Auth email, password, new-password | Add autoComplete ✓ |
| accessibilityRole + accessibilityState | Buttons, links, pickers, settings | accessibilityRole="button"/"link", accessibilityState ✓ |
| Picker components | PriorityPicker, ProjectPicker, TagChipPicker | accessibilityLabel, accessibilityState on all options ✓ |

### Medium Priority (Deferred)

| Issue | Location |
|-------|----------|
| prefers-reduced-motion | Animations (none found) |
| Skip link for main content | Layout |
| Scroll-margin-top on heading anchors | — |

### Passing

- Most icon buttons have aria-label or title
- Links use `<Link>` for navigation
- Semantic HTML in key areas
- content-visibility for list performance
