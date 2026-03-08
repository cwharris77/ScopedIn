/**
 * Calculates total actual_seconds by adding elapsed time since started_at
 * to the existing accumulated seconds.
 */
export function calcElapsedSeconds(startedAt: string | null, actualSeconds: number): number {
  if (!startedAt) return actualSeconds;
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000));
  return actualSeconds + elapsed;
}
