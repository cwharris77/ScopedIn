/**
 * Shared PostHog event names and property keys.
 * Use these constants so web and mobile send consistent events for cross-platform funnels.
 */
export const POSTHOG_EVENTS = {
  USER_SIGNED_UP: 'user_signed_up',
  USER_SIGNED_IN: 'user_signed_in',
  USER_SIGNED_OUT: 'user_signed_out',
  TASK_CREATED: 'task_created',
  TASK_UPDATED: 'task_updated',
  TASK_STARTED: 'task_started',
  TASK_PAUSED: 'task_paused',
  TASK_COMPLETED: 'task_completed',
  TASK_REOPENED: 'task_reopened',
  TASK_DELETED: 'task_deleted',
  PROJECT_CREATED: 'project_created',
  PROJECT_DELETED: 'project_deleted',
  TAG_CREATED: 'tag_created',
  GOAL_ADDED: 'goal_added',
  GOAL_REMOVED: 'goal_removed',
  ACCOUNT_DELETED: 'account_deleted',
  AI_INSIGHTS_VIEWED: 'ai_insights_viewed',
  VIEW_MODE_CHANGED: 'view_mode_changed',
  LOGIN_ERROR: 'login_error',
  FOCUS_SESSION_STARTED: 'focus_session_started',
  FOCUS_SESSION_COMPLETED: 'focus_session_completed',
  FOCUS_SESSION_ABANDONED: 'focus_session_abandoned',
} as const;

export type PostHogEventName = (typeof POSTHOG_EVENTS)[keyof typeof POSTHOG_EVENTS];

export const AUTH_METHODS = ['email', 'magic_link', 'google', 'github', 'apple'] as const;
export type AuthMethod = (typeof AUTH_METHODS)[number];
