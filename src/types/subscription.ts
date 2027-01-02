/**
 * Subscription types — business-level plan tracking.
 */

export type SubscriptionTier = 'free' | 'bronze' | 'silver' | 'gold';

export type SubscriptionStatus = 'active' | 'pending' | 'past_due' | 'cancelled';

export type BillingPeriod = 'monthly' | 'annually';

export interface BusinessSubscription {
  id?: number;
  business_id: number;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  billing_period?: BillingPeriod;
  provider?: string;
  plan_code?: string | null;
  transaction_id?: string | null;
  subscription_code?: string | null;
  subscription_token?: string | null;
  amount?: number | null;
  currency?: string;
  current_period_end?: string | null;
  trial_started_at?: string | null;
  trial_ends_at?: string | null;
  trial_fallback_tier?: SubscriptionTier | null;
  trial_code_id?: number | null;
  created_at?: string;
  updated_at?: string;
}
