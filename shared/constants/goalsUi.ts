/**
 * Shared copy for goals management (Insights + upgrade messaging).
 */

export const GOALS_UI_COPY = {
  sectionTitle: 'Your goals',
  intro:
    'Set targets for weekly accuracy, tasks completed, hours logged, or scope a goal to one project or tag. AI insights use these for context.',
  /** One line under the Insights card title */
  introShort:
    'Track accuracy, tasks/week, hours logged, or focus on a project or tag. Used in AI insights.',
  emptyHint:
    'Add a goal below — e.g. 85% accuracy, 5 tasks/week, 10h tracked, or a scoped combo.',
  freeLimitTitle: 'Free plan: 1 active goal',
  freeLimitBody:
    'Focus on one target at a time. Pro unlocks unlimited goals so you can mix types and scopes.',
} as const;
