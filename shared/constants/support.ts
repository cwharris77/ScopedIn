/** In-app and marketing contact for help, billing, and feedback. */
export const SUPPORT_EMAIL = 'support@scopedin.app';

export function getSupportMailtoUrl(options?: { subject?: string }): string {
  const base = `mailto:${SUPPORT_EMAIL}`;
  if (!options?.subject) {
    return base;
  }
  return `${base}?subject=${encodeURIComponent(options.subject)}`;
}
