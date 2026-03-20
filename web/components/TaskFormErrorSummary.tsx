'use client';

import { TASK_FORM_WEB } from '@shared/constants';
import {
  listTaskFormErrors,
  taskFormErrorFieldLabel,
  type TaskFormErrorKey,
  type TaskFormErrorSummaryInput,
} from '@shared/utils/taskFormErrors';
type Anchors = Record<TaskFormErrorKey, string>;

export type TaskFormErrorSummaryProps = {
  /** RHF errors — only title, dueDate, hoursStr are listed */
  errors: TaskFormErrorSummaryInput;
  isSubmitted: boolean;
  /** Stable id for the summary region (must be unique per form on the page) */
  summaryRegionId: string;
  anchors: Anchors;
};

function focusDurationFirstInput(sectionEl: HTMLElement) {
  const input = sectionEl.querySelector<HTMLInputElement>('input');
  input?.focus();
}

export function TaskFormErrorSummary({
  errors,
  isSubmitted,
  summaryRegionId,
  anchors,
}: TaskFormErrorSummaryProps) {
  const items = listTaskFormErrors(errors as TaskFormErrorSummaryInput);
  if (!isSubmitted || items.length === 0) return null;

  const goToField = (key: TaskFormErrorKey) => {
    const id = anchors[key];
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (key === 'hoursStr' && el instanceof HTMLElement) {
      focusDurationFirstInput(el);
      return;
    }
    if (el instanceof HTMLElement && 'focus' in el) {
      el.focus();
    }
  };

  return (
    <div
      id={summaryRegionId}
      role="region"
      aria-live="polite"
      aria-labelledby={`${summaryRegionId}-heading`}
      className="border-danger/35 bg-danger/10 rounded-xl border px-3 py-3">
      <p id={`${summaryRegionId}-heading`} className="text-danger text-sm font-semibold">
        {TASK_FORM_WEB.errorSummaryHeading}
      </p>
      <ul className="mt-2 list-none space-y-2 text-sm">
        {items.map(({ key, message }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => goToField(key)}
              className="text-primary w-full rounded-md py-1 text-left underline-offset-2 transition hover:opacity-85 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none">
              <span className="font-medium text-white">{taskFormErrorFieldLabel(key)}:</span>{' '}
              <span className="text-text-secondary">{message}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
