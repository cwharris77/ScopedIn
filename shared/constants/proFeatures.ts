/**
 * Shared Pro tier bullets for web + mobile paywalls.
 * Platform-only lines live next to each app: spread `PRO_FEATURES_BASE` and append
 * `PRO_FEATURES_WEB_ONLY` / `PRO_FEATURES_MOBILE_ONLY` (or equivalent) so the lists
 * can diverge without duplicating the core set.
 */
export const PRO_FEATURES_BASE = [
  'Higher AI insights usage limit',
  'Advanced analytics by project & tag',
  'CSV / JSON data export',
  'Custom accent colors (coming soon)',
  'Shareable stat cards (coming soon)',
  'Advanced recurring patterns (coming soon)',
  'Focus / Pomodoro timer (coming soon)',
  'Google Calendar sync (coming soon)',
] as const;
