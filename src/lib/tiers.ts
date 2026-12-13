import type { SubscriptionTier } from "@prisma/client";

export interface TierLimits {
  tier: SubscriptionTier;
  label: string;
  maxActiveTrips: number | null; // null = unlimited
  monthlyAiCredits: number;
  priceBdtPerMonth: number;
}

export const TIER_LIMITS: Record<SubscriptionTier, TierLimits> = {
  free: {
    tier: "free",
    label: "Free",
    maxActiveTrips: 2,
    monthlyAiCredits: 3,
    priceBdtPerMonth: 0,
  },
  plus: {
    tier: "plus",
    label: "Plus",
    maxActiveTrips: 6,
    monthlyAiCredits: 20,
    priceBdtPerMonth: 299,
  },
  pro: {
    tier: "pro",
    label: "Pro",
    maxActiveTrips: null,
    monthlyAiCredits: 100,
    priceBdtPerMonth: 799,
  },
};

export function getTierLimits(tier: SubscriptionTier): TierLimits {
  return TIER_LIMITS[tier] ?? TIER_LIMITS.free;
}

export function getStartOfMonth(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export function canCreateActiveTrip(
  tier: SubscriptionTier,
  currentActiveCount: number
): boolean {
  const limits = getTierLimits(tier);
  if (limits.maxActiveTrips === null) return true;
  return currentActiveCount < limits.maxActiveTrips;
}

export function remainingAiCredits(
  tier: SubscriptionTier,
  usedThisMonth: number
): number {
  const limits = getTierLimits(tier);
  return Math.max(0, limits.monthlyAiCredits - usedThisMonth);
}
