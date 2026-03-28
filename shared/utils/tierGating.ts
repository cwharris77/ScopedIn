export const TIER_LIMITS = {
  free: {
    maxActiveGoals: 1,
    aiCreditsPerWeek: 7,
    canExport: false,
    advancedRecurrence: false,
    canAdvancedAnalytics: false,
    canFocusMode: false,
    canDocumentIngestion: false,
  },
  pro: {
    maxActiveGoals: Infinity,
    aiCreditsPerWeek: 30,
    canExport: true,
    advancedRecurrence: true,
    canAdvancedAnalytics: true,
    canFocusMode: true,
    canDocumentIngestion: true,
  },
} as const;

export type Tier = keyof typeof TIER_LIMITS;

export function getTierLimits(tier: string) {
  return TIER_LIMITS[tier as Tier] ?? TIER_LIMITS.free;
}

export function isPro(tier: string): boolean {
  return tier === 'pro';
}

/**
 * Returns true if the user has a lifetime (one-time) purchase.
 * Lifetime users are pro with no expiry date (null / undefined = no renewal).
 * Recurring pro subscribers have a non-null subscription_expires_at.
 */
export function isLifetime(tier: string, subscriptionExpiresAt: string | null | undefined): boolean {
  return tier === 'pro' && (subscriptionExpiresAt === null || subscriptionExpiresAt === undefined);
}
