/**
 * Subscription Service
 * Reads business_subscriptions (read-only on the API); all writes go through
 * the /api/v1/payments/* endpoints, which are the table's only writer.
 */

import { foroApiClient } from '../backend';
import type { BillingPeriod, BusinessSubscription } from '../types/subscription';

const BASE = '/api/v1/business-subscriptions';

interface ApiRow {
  id: number;
  businessId: number;
  tier: string;
  status: string;
  billingPeriod: string | null;
  provider: string | null;
  planCode: string | null;
  transactionId: string | null;
  subscriptionCode: string | null;
  subscriptionToken: string | null;
  amount: string | null;
  currency: string | null;
  currentPeriodEnd: string | null;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  trialFallbackTier?: string | null;
  trialCodeId?: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

function fromApi(row: ApiRow): BusinessSubscription {
  return {
    id: row.id,
    business_id: row.businessId,
    tier: row.tier as BusinessSubscription['tier'],
    status: row.status as BusinessSubscription['status'],
    billing_period: (row.billingPeriod as BillingPeriod | null) ?? undefined,
    provider: row.provider ?? undefined,
    plan_code: row.planCode,
    transaction_id: row.transactionId,
    subscription_code: row.subscriptionCode,
    subscription_token: row.subscriptionToken,
    amount: row.amount != null ? Number(row.amount) : null,
    currency: row.currency ?? undefined,
    current_period_end: row.currentPeriodEnd,
    trial_started_at: row.trialStartedAt ?? null,
    trial_ends_at: row.trialEndsAt ?? null,
    trial_fallback_tier: (row.trialFallbackTier as BusinessSubscription['trial_fallback_tier']) ?? null,
    trial_code_id: row.trialCodeId ?? null,
    created_at: row.createdAt ?? undefined,
    updated_at: row.updatedAt ?? undefined,
  };
}

export interface LivePricingPlan {
  tier: string;
  period: BillingPeriod;
  planCode: string | null;
  amount: number;
  currency: string;
}

export type PlanChangeType = 'upgrade' | 'downgrade';

export interface ChangePlanResult {
  subscription: BusinessSubscription;
  changeType: PlanChangeType;
  /** Major currency unit charged right now, or null when nothing was charged (a scheduled downgrade). */
  chargedAmount: number | null;
  /** 'immediate' for an upgrade, or the ISO datetime the downgrade takes effect. */
  effectiveAt: 'immediate' | string;
}

interface ChangePlanApiResult {
  subscription: ApiRow;
  changeType: PlanChangeType;
  chargedAmount: number | null;
  effectiveAt: string;
}

export class SubscriptionService {
  /** Live per-tier pricing sourced from Paystack — see usePricingStore for the cached/merged view. */
  static async getPlans(): Promise<LivePricingPlan[]> {
    const response = await foroApiClient.get<LivePricingPlan[]>('/api/v1/payments/plans');
    return response.data ?? [];
  }

  static async findByBusinessId(businessId: number): Promise<BusinessSubscription | null> {
    const response = await foroApiClient.get<ApiRow[]>(BASE, { businessId, limit: 1 });
    const row = (response.data ?? [])[0];
    return row ? fromApi(row) : null;
  }

  /** Creates or resets the business's row to the Free tier — reached even for a first-time signup, not just downgrades. */
  static async selectFreeTier(businessId: number): Promise<BusinessSubscription> {
    const response = await foroApiClient.post<ApiRow>('/api/v1/payments/select-free-tier', { businessId });
    return fromApi(response.data);
  }

  /** Starts a paid checkout; returns the Paystack authorization URL to redirect the browser to. */
  static async initiateCheckout(
    businessId: number,
    tier: Exclude<BusinessSubscription['tier'], 'free'>,
    customerEmail: string,
    period: BillingPeriod = 'monthly'
  ): Promise<{ authorizationUrl: string; reference: string }> {
    const response = await foroApiClient.post<{ authorizationUrl: string; reference: string }>(
      '/api/v1/payments/initiate',
      { businessId, tier, customerEmail, period }
    );
    return response.data;
  }

  /** Re-verifies a pending transaction with Paystack — a fallback for when the browser returns before the webhook lands. */
  static async verifyTransaction(transactionId: string): Promise<BusinessSubscription | null> {
    const response = await foroApiClient.get<ApiRow | null>(`/api/v1/payments/transaction/${transactionId}`);
    return response.data ? fromApi(response.data) : null;
  }

  /** Redeems an admin-issued promo code and returns the updated subscription row. */
  static async redeemPromoCode(businessId: number, promoCode: string): Promise<BusinessSubscription> {
    const response = await foroApiClient.post<{ subscription: ApiRow }>(
      '/api/v1/subscriptions/redeem-code',
      { businessId, promoCode }
    );
    return fromApi(response.data.subscription);
  }

  static async cancel(businessId: number): Promise<BusinessSubscription> {
    const response = await foroApiClient.post<ApiRow>('/api/v1/payments/subscription/cancel', { businessId });
    return fromApi(response.data);
  }

  /**
   * Switches an already-paying business to a different tier/billing period.
   * Upgrades charge the prorated difference on the saved card immediately; downgrades
   * are scheduled to take effect at `effectiveAt` with no charge now. Requires the
   * user's current login password as a step-up confirmation for this billing action.
   */
  static async changePlan(
    businessId: number,
    tier: BusinessSubscription['tier'],
    period: BillingPeriod,
    customerEmail: string,
    password: string
  ): Promise<ChangePlanResult> {
    const response = await foroApiClient.post<ChangePlanApiResult>('/api/v1/payments/change-plan', {
      businessId,
      tier,
      period,
      customerEmail,
      password,
    });
    return {
      subscription: fromApi(response.data.subscription),
      changeType: response.data.changeType,
      chargedAmount: response.data.chargedAmount,
      effectiveAt: response.data.effectiveAt,
    };
  }
}

export default SubscriptionService;
