/**
 * User-facing copy for task create/edit forms (web + mobile).
 * Matches Zod in taskForm.ts: `title` required; `dueDate` required only when repeats are enabled.
 */

export const TASK_FORM_WEB = {
  /** Muted part of the legend (leading * uses `text-danger` in UI) */
  requiredLegendRest: "Required",
  title: "Title",
  titleRequiredSuffix: "*",
  description: "Description",
  descriptionPlaceholder: "Add context, links, or next steps",
  dueDate: "Due date",
  dueDateOptional: "Due date",
  /** Shown above the submit button when validation fails (esp. long / scrolled forms) */
  errorSummaryHeading: "Fix these issues to continue:",
  /** Label for duration-related Zod errors in the submit-area summary */
  errorSummaryEstimatedDuration: "Estimated duration",
} as const;

/** Mobile labels match existing uppercase section headers */
export const TASK_FORM_MOBILE = {
  requiredLegendRest: "REQUIRED",
  /** Required asterisk is styled with `Colors.danger` in the screen */
  title: "TITLE",
  description: "DESCRIPTION",
  descriptionPlaceholder: "Add context, links, or next steps",
  dueDate: "DUE DATE",
  dueDateOptional: "DUE DATE",
} as const;
