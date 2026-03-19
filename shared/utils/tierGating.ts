export const TIER_LIMITS = {
  free: {
    maxActiveGoals: 1,
    aiCreditsPerWeek: 7,
    canExport: false,
    advancedRecurrence: false,
  },
  pro: {
    maxActiveGoals: Infinity,
    aiCreditsPerWeek: 30,
    canExport: true,
    advancedRecurrence: true,
  },
} as const;

export type Tier = keyof typeof TIER_LIMITS;

export function getTierLimits(tier: string) {
  return TIER_LIMITS[tier as Tier] ?? TIER_LIMITS.free;
}

export function isPro(tier: string): boolean {
  return tier === 'pro';
}
