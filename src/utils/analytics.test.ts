import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  __resetAnalyticsForTests,
  captureAttribution,
  getAttribution,
  initAnalytics,
  trackEvent,
  trackOnce,
} from './analytics';

describe('analytics', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    delete window.owleeEvent;
    __resetAnalyticsForTests();
  });

  it('captures UTM attribution and includes it on custom events', () => {
    const owleeEvent = vi.fn();
    window.owleeEvent = owleeEvent;
    window.history.replaceState({}, '', '/?utm_source=google&utm_medium=cpc&utm_campaign=launch');

    captureAttribution();
    expect(getAttribution()).toMatchObject({
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: 'launch',
    });

    trackEvent('cta_clicked', { location: 'hero', label: 'Start for free' });

    expect(owleeEvent).toHaveBeenCalledWith('cta_clicked', {
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: 'launch',
      landing_page: '/',
      location: 'hero',
      label: 'Start for free',
    });
  });

  it('queues events until the Owlee tracker is available', () => {
    const owleeEvent = vi.fn();
    trackEvent('signup_started', { page: 'register' });
    expect(owleeEvent).not.toHaveBeenCalled();

    window.owleeEvent = owleeEvent;
    initAnalytics();
    expect(owleeEvent).toHaveBeenCalledWith('signup_started', expect.objectContaining({ page: 'register' }));
  });

  it('fires trackOnce events at most once per session', () => {
    const owleeEvent = vi.fn();
    window.owleeEvent = owleeEvent;

    trackOnce('signup_started', 'signup_started', { page: 'register' });
    trackOnce('signup_started', 'signup_started', { page: 'register' });

    expect(owleeEvent).toHaveBeenCalledTimes(1);
  });

  it('never throws when storage or tracker access fails', () => {
    window.owleeEvent = vi.fn(() => {
      throw new Error('tracker blocked');
    });
    expect(() => trackEvent('cta_clicked', { location: 'hero' })).not.toThrow();
  });
});
