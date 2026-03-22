export type PaywallFeature = 'focus' | 'analytics' | 'export' | 'goals' | 'recurrence';

export const PAYWALL_FEATURE_CONTEXT: Record<PaywallFeature, { headline: string; description: string }> = {
  focus: {
    headline: 'Unlock Focus mode',
    description: 'Deep work sessions with Pomodoro timer — stay in the zone.',
  },
  analytics: {
    headline: 'Unlock advanced analytics',
    description: 'Per-project and per-tag breakdowns to understand your time.',
  },
  export: {
    headline: 'Export your task data',
    description: 'Download your full task history as CSV or JSON.',
  },
  goals: {
    headline: 'Unlock unlimited goals',
    description: 'Track as many active goals as you need.',
  },
  recurrence: {
    headline: 'Unlock advanced recurrence',
    description: 'Custom patterns, bi-weekly, weekdays-only, and more.',
  },
};

export function isPaywallFeature(value: unknown): value is PaywallFeature {
  return typeof value === 'string' && value in PAYWALL_FEATURE_CONTEXT;
}
