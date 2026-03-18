/**
 * AI Insights unlock logic. Use these helpers so presentation components only render UI.
 */

/** Returns true when the user has not yet met the minimum tasks to unlock AI insights. */
export function shouldShowAIInsightsUnlock(tasksNeeded: number): boolean {
  return tasksNeeded > 0;
}

/** Message shown when AI insights are locked (before minimum tasks). */
export const AI_INSIGHTS_UNLOCK_MESSAGE =
  'Complete 5 tasks with time estimates to unlock AI insights. For insights by project or tag, include at least 2 tasks that share a project or tag.';
