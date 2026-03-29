export const TIER_LIMITS = {
  free: {
    maxActiveGoals: 1,
    canExport: true,
    maxExportDays: 30,
    advancedRecurrence: false,
    canAdvancedAnalytics: false,
    canFocusMode: true,
    allFocusPresets: false,
    canDocumentIngestion: false,
  },
  pro: {
    maxActiveGoals: Infinity,
    canExport: true,
    maxExportDays: Infinity,
    advancedRecurrence: true,
    canAdvancedAnalytics: true,
    canFocusMode: true,
    allFocusPresets: true,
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
