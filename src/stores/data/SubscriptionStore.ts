import { create } from 'zustand';
import SubscriptionService, { type ChangePlanResult } from '../../services/subscriptionService';
import type { BillingPeriod, BusinessSubscription, SubscriptionTier } from '../../types/subscription';

/**
 * A subscription only counts as its paid tier while `status === 'active'`.
 * Anything else (no row yet, pending checkout, a lapsed/past-due payment)
 * falls back to Free-tier limits — there is no "blocked" state, only "free".
 * An expired promo trial immediately falls back to its fallback tier (bronze)
 * even before the cron stamps the row.
 */
export function getEffectiveTier(subscription: BusinessSubscription | null): SubscriptionTier {
  if (!subscription || subscription.status !== 'active') return 'free';
  if (subscription.trial_ends_at) {
    const raw = subscription.trial_ends_at.trim();
    const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
    const endsMs = Date.parse(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
    if (!Number.isFinite(endsMs) || endsMs <= Date.now()) {
      return subscription.trial_fallback_tier ?? 'bronze';
    }
  }
  return subscription.tier;
}

export function isSubscriptionOnActiveTrial(
  subscription: BusinessSubscription | null,
  nowMs: number = Date.now()
): boolean {
  if (!subscription || subscription.status !== 'active' || !subscription.trial_ends_at) {
    return false;
  }
  const raw = subscription.trial_ends_at.trim();
  const iso = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const endsMs = Date.parse(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
  return Number.isFinite(endsMs) && endsMs > nowMs;
}

interface SubscriptionState {
  currentSubscription: BusinessSubscription | null;
  loading: boolean;
  error: string | null;
  /** Machine-readable error code from the last failed API call (e.g. NO_SAVED_AUTHORIZATION). */
  errorCode: string | null;
  fetchForBusiness: (businessId: number) => Promise<void>;
  /** Loads the business's subscription, auto-creating an active Free row if none exists yet. */
  ensureSubscription: (businessId: number) => Promise<void>;
  selectFreeTier: (businessId: number) => Promise<void>;
  redeemPromoCode: (businessId: number, promoCode: string) => Promise<BusinessSubscription>;
  startPaidCheckout: (
    businessId: number,
    tier: SubscriptionTier,
    customerEmail: string,
    period?: BillingPeriod
  ) => Promise<string | null>;
  reconcilePending: () => Promise<void>;
  /** Cancels any active paid plan and reverts the business to Free. Returns false (with `error` set) if the API call fails. */
  cancel: () => Promise<boolean>;
  /** Upgrades/downgrades an already-paying business. Returns null (with `error` set) if the API call fails. */
  changePlan: (
    businessId: number,
    tier: SubscriptionTier,
    period: BillingPeriod,
    customerEmail: string,
    password: string
  ) => Promise<ChangePlanResult | null>;
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  currentSubscription: null,
  loading: false,
  error: null,
  errorCode: null,

  fetchForBusiness: async (businessId: number) => {
    set({ loading: true, error: null });
    try {
      const currentSubscription = await SubscriptionService.findByBusinessId(businessId);
      set({ currentSubscription, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load subscription';
      set({ error: message, loading: false, currentSubscription: null });
    }
  },

  ensureSubscription: async (businessId: number) => {
    set({ loading: true, error: null });
    try {
      let subscription = await SubscriptionService.findByBusinessId(businessId);
      if (!subscription) {
        subscription = await SubscriptionService.selectFreeTier(businessId);
      }
      set({ currentSubscription: subscription, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load subscription';
      set({ error: message, loading: false });
    }
  },

  selectFreeTier: async (businessId: number) => {
    set({ loading: true, error: null });
    try {
      const currentSubscription = await SubscriptionService.selectFreeTier(businessId);
      set({ currentSubscription, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to select the free plan';
      set({ error: message, loading: false });
    }
  },

  redeemPromoCode: async (businessId: number, promoCode: string) => {
    set({ loading: true, error: null });
    try {
      const currentSubscription = await SubscriptionService.redeemPromoCode(businessId, promoCode);
      set({ currentSubscription, loading: false });
      return currentSubscription;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to redeem promo code';
      set({ error: message, loading: false });
      throw err;
    }
  },

  startPaidCheckout: async (businessId: number, tier: SubscriptionTier, customerEmail: string, period: BillingPeriod = 'monthly') => {
    if (tier === 'free') return null;
    set({ error: null });
    try {
      const { authorizationUrl } = await SubscriptionService.initiateCheckout(businessId, tier, customerEmail, period);
      return authorizationUrl;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start checkout';
      set({ error: message });
      return null;
    }
  },

  // Force-refreshes the pending subscription's status against Paystack — a fallback
  // for when the browser returns to /payment/success before the webhook has landed.
  reconcilePending: async () => {
    const { currentSubscription } = get();
    if (!currentSubscription?.transaction_id || currentSubscription.status !== 'pending') return;
    try {
      const subscription = await SubscriptionService.verifyTransaction(currentSubscription.transaction_id);
      if (subscription) set({ currentSubscription: subscription });
    } catch {
      // Swallow — the polling loop in PaymentSuccess.tsx degrades to its timeout state.
    }
  },

  cancel: async () => {
    const { currentSubscription } = get();
    if (!currentSubscription) return false;
    set({ loading: true, error: null });
    try {
      const subscription = await SubscriptionService.cancel(currentSubscription.business_id);
      set({ currentSubscription: subscription, loading: false });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to cancel subscription';
      set({ error: message, loading: false });
      return false;
    }
  },

  changePlan: async (
    businessId: number,
    tier: SubscriptionTier,
    period: BillingPeriod,
    customerEmail: string,
    password: string
  ) => {
    set({ loading: true, error: null, errorCode: null });
    try {
      const result = await SubscriptionService.changePlan(businessId, tier, period, customerEmail, password);
      set({ currentSubscription: result.subscription, loading: false, errorCode: null });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to change your plan';
      const errorCode =
        (err as { data?: { error?: string } })?.data?.error ?? null;
      set({ error: message, loading: false, errorCode });
      return null;
    }
  },
}));

export default useSubscriptionStore;
