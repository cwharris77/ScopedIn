/** In-app and marketing contact for help, billing, and feedback. */
export const SUPPORT_EMAIL = 'support@scopedin.app';

/** Public web origin for help links opened from mobile (absolute URLs). */
export const SUPPORT_SITE_ORIGIN = 'https://scopedin.app';

/** Paths for form-based contact (Next.js app). */
export const SUPPORT_FORM_PATH = '/contact';
export const FEEDBACK_FORM_PATH = '/feedback';

export function getSupportFormUrl(): string {
  return `${SUPPORT_SITE_ORIGIN}${SUPPORT_FORM_PATH}`;
}

export function getFeedbackFormUrl(): string {
  return `${SUPPORT_SITE_ORIGIN}${FEEDBACK_FORM_PATH}`;
}

/** POST endpoint for contact / feedback (web + native). */
export const SUPPORT_SUBMISSION_API_PATH = '/api/support-submission';

export function getSupportSubmissionUrl(siteOrigin: string = SUPPORT_SITE_ORIGIN): string {
  const base = siteOrigin.replace(/\/$/, '');
  return `${base}${SUPPORT_SUBMISSION_API_PATH}`;
}

export function getSupportMailtoUrl(options?: { subject?: string }): string {
  const base = `mailto:${SUPPORT_EMAIL}`;
  if (!options?.subject) {
    return base;
  }
  return `${base}?subject=${encodeURIComponent(options.subject)}`;
}
