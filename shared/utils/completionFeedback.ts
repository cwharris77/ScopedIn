export interface CompletionFeedbackInput {
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  primaryTag?: string | null;
}

/**
 * Returns a one-sentence completion insight comparing estimate vs actual.
 * Returns null if there's insufficient data to say anything meaningful.
 */
export function getCompletionFeedback(input: CompletionFeedbackInput): string | null {
  const { estimatedMinutes, actualMinutes, primaryTag } = input;

  if (
    !Number.isFinite(estimatedMinutes) ||
    !Number.isFinite(actualMinutes) ||
    estimatedMinutes == null ||
    actualMinutes == null ||
    estimatedMinutes < 1 ||
    actualMinutes < 1
  ) {
    return null;
  }

  const ratio = actualMinutes / estimatedMinutes;
  const tag = primaryTag ? ` for ${primaryTag} tasks` : '';

  if (ratio >= 0.8 && ratio <= 1.2) {
    return `Spot on — estimated ${estimatedMinutes} min, took ${actualMinutes} min.`;
  }

  if (ratio >= 2) {
    const mult = Math.round(ratio);
    const multStr = mult === 2 ? 'twice' : `${mult}×`;
    return `Took ${multStr} as long as estimated (${actualMinutes} min vs ${estimatedMinutes} min)${tag}.`;
  }

  if (ratio > 1.2) {
    const pct = Math.round((ratio - 1) * 100);
    return `Took ${pct}% longer than estimated (${actualMinutes} min vs ${estimatedMinutes} min)${tag}.`;
  }

  if (ratio <= 0.5) {
    return `Finished faster than expected — ${actualMinutes} min vs ${estimatedMinutes} min estimated${tag}.`;
  }

  // ratio < 0.8 — slightly under
  return `Finished a bit ahead of schedule — ${actualMinutes} min vs ${estimatedMinutes} min estimated.`;
}
