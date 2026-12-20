/**
 * @memoryos/billing
 * 
 * Subscription Validation Service.
 * Manages subscription tiers, entitlement checks, and payment webhook handling.
 * In production, integrates with Stripe (web) and RevenueCat (mobile).
 */

export type SubscriptionTier = 'FREE' | 'PREMIUM' | 'PREMIUM_PLUS';
export type SubscriptionStatus = 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED' | 'EXPIRED';

export interface Subscription {
  id: string;
  userId: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  createdAt: Date;
}

/**
 * Feature entitlements per subscription tier.
 */
export interface TierEntitlements {
  maxMemories: number;
  maxStories: number;
  maxMediaSizeMb: number;
  studioAccess: boolean;
  wrappedAccess: boolean;
  aiExtraction: boolean;
  prioritySupport: boolean;
}

const TIER_ENTITLEMENTS: Record<SubscriptionTier, TierEntitlements> = {
  FREE: {
    maxMemories: 50,
    maxStories: 2,
    maxMediaSizeMb: 10,
    studioAccess: false,
    wrappedAccess: false,
    aiExtraction: true, // limited
    prioritySupport: false,
  },
  PREMIUM: {
    maxMemories: 500,
    maxStories: 20,
    maxMediaSizeMb: 50,
    studioAccess: true,
    wrappedAccess: true,
    aiExtraction: true,
    prioritySupport: false,
  },
  PREMIUM_PLUS: {
    maxMemories: Infinity,
    maxStories: Infinity,
    maxMediaSizeMb: 100,
    studioAccess: true,
    wrappedAccess: true,
    aiExtraction: true,
    prioritySupport: true,
  },
};

/**
 * Returns the entitlements for a subscription tier.
 */
export function getEntitlements(tier: SubscriptionTier): TierEntitlements {
  return TIER_ENTITLEMENTS[tier];
}

/**
 * Checks whether a user's subscription grants access to a feature.
 */
export function hasEntitlement(
  subscription: Subscription,
  feature: keyof TierEntitlements
): boolean {
  if (subscription.status !== 'ACTIVE' && subscription.status !== 'TRIALING') {
    // Expired or canceled subscriptions fall back to FREE tier
    return !!TIER_ENTITLEMENTS.FREE[feature];
  }

  const entitlements = TIER_ENTITLEMENTS[subscription.tier];
  const value = entitlements[feature];
  return typeof value === 'boolean' ? value : (value as number) > 0;
}

/**
 * Checks if a user can create more memories under their plan.
 */
export function canCreateMemory(
  subscription: Subscription,
  currentMemoryCount: number
): { allowed: boolean; remaining: number } {
  const entitlements = getActiveEntitlements(subscription);
  const remaining = entitlements.maxMemories - currentMemoryCount;
  return {
    allowed: remaining > 0,
    remaining: Math.max(0, remaining),
  };
}

/**
 * Returns effective entitlements based on subscription status.
 */
function getActiveEntitlements(subscription: Subscription): TierEntitlements {
  if (subscription.status === 'ACTIVE' || subscription.status === 'TRIALING') {
    return TIER_ENTITLEMENTS[subscription.tier];
  }
  return TIER_ENTITLEMENTS.FREE;
}

/**
 * Mock function to create a subscription.
 * Production: Stripe Checkout / RevenueCat purchase flow.
 */
export async function createSubscription(
  userId: string,
  tier: SubscriptionTier
): Promise<Subscription> {
  await new Promise((resolve) => setTimeout(resolve, 200));

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  return {
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    userId,
    tier,
    status: 'ACTIVE',
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: false,
    createdAt: now,
  };
}

/**
 * Mock function to cancel a subscription at period end.
 */
export async function cancelSubscription(
  subscription: Subscription
): Promise<Subscription> {
  await new Promise((resolve) => setTimeout(resolve, 100));

  return {
    ...subscription,
    cancelAtPeriodEnd: true,
  };
}
