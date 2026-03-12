/**
 * AI Insights unlock logic. Use these helpers so presentation components only render UI.
 */

/** Returns true when the user has not yet met the minimum tasks to unlock AI insights. */
export function shouldShowAIInsightsUnlock(tasksNeeded: number): boolean {
  return tasksNeeded > 0;
}

/** Message shown when AI insights are locked (before minimum tasks). */
export const AI_INSIGHTS_UNLOCK_MESSAGE =
  'Pattern detection requires at least 5 completed tasks with time estimates and 2 tasks in the same project or tag.';
