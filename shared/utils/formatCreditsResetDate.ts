/**
 * Formats the credits_reset_at ISO timestamp into a short readable date.
 * Returns null if resetAt is undefined.
 */
export function formatCreditsResetDate(resetAt: string | undefined): string | null {
  if (!resetAt) return null;
  const date = new Date(resetAt);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}
