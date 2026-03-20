import { TASK_FORM_WEB } from '../constants/taskFormUi';

export const TASK_FORM_ERROR_KEYS = ['title', 'dueDate', 'hoursStr'] as const;
export type TaskFormErrorKey = (typeof TASK_FORM_ERROR_KEYS)[number];

/** Narrow RHF/Zod field errors to keys we surface in the submit-area summary. */
export type TaskFormErrorSummaryInput = Partial<
  Record<TaskFormErrorKey, { message?: string } | undefined>
>;

export function listTaskFormErrors(
  errors: TaskFormErrorSummaryInput
): { key: TaskFormErrorKey; message: string }[] {
  const out: { key: TaskFormErrorKey; message: string }[] = [];
  for (const key of TASK_FORM_ERROR_KEYS) {
    const err = errors[key];
    const msg = err?.message;
    if (typeof msg === 'string' && msg.trim() !== '') {
      out.push({ key, message: msg });
    }
  }
  return out;
}

export function taskFormErrorFieldLabel(key: TaskFormErrorKey): string {
  switch (key) {
    case 'title':
      return TASK_FORM_WEB.title;
    case 'dueDate':
      return TASK_FORM_WEB.dueDate;
    case 'hoursStr':
      return TASK_FORM_WEB.errorSummaryEstimatedDuration;
  }
}
