import { beforeEach, describe, expect, it, vi } from 'vitest';
import { META_EVENT_MAP, __resetAdsForTests, trackAdEvent } from './ads';

describe('ads tracking', () => {
  beforeEach(() => {
    delete window.fbq;
    delete window.gtag;
    delete window.dataLayer;
    __resetAdsForTests();
  });

  it('maps key funnel events to Meta standard events', () => {
    expect(META_EVENT_MAP.signup_completed).toBe('CompleteRegistration');
    expect(META_EVENT_MAP.checkout_started).toBe('InitiateCheckout');
    expect(META_EVENT_MAP.subscription_activated).toBe('Purchase');
  });

  it('forwards mapped events (with value) to fbq', () => {
    const fbq = vi.fn();
    window.fbq = fbq as unknown as NonNullable<typeof window.fbq>;
    trackAdEvent('subscription_activated', { tier: 'bronze', value: 149, currency: 'ZAR' });
    expect(fbq).toHaveBeenCalledWith('track', 'Purchase', {
      value: 149,
      currency: 'ZAR',
      content_name: 'bronze',
    });
  });

  it('is a no-op for unmapped events and never throws', () => {
    const fbq = vi.fn();
    window.fbq = fbq as unknown as NonNullable<typeof window.fbq>;
    expect(() => trackAdEvent('cta_clicked', { location: 'hero' })).not.toThrow();
    expect(fbq).not.toHaveBeenCalled();
  });
});
