export const COMPLETION_REASONS = [
  { id: 'interruptions', label: 'Interruptions' },
  { id: 'took_longer', label: 'Took longer than expected' },
  { id: 'went_faster', label: 'Went faster than expected' },
  { id: 'hit_a_snag', label: 'Hit a snag' },
  { id: 'went_as_planned', label: 'Went as planned' },
  { id: 'other', label: 'Other' },
] as const;

export type CompletionReasonId = (typeof COMPLETION_REASONS)[number]['id'];
