/**
 * Optional advertising measurement: Google Ads / Google tag and Meta Pixel.
 *
 * Loaded only when the matching VITE_* IDs are configured at build time.
 * The IDs are public client identifiers (not secrets). Event mapping listens
 * to the same funnel events tracked in `analytics.ts`, so Owlee, Google Ads and
 * Meta all see consistent conversions. Never throws into the UI.
 */

type GtagFn = (...args: unknown[]) => void;

interface FbqFn {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: FbqFn;
  loaded: boolean;
  version: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

const GOOGLE_ADS_ID = String(import.meta.env.VITE_GOOGLE_ADS_ID ?? '').trim();
const GOOGLE_TAG_ID = String(import.meta.env.VITE_GOOGLE_TAG_ID ?? '').trim();
const META_PIXEL_ID = String(import.meta.env.VITE_META_PIXEL_ID ?? '').trim();
const GOOGLE_ADS_SIGNUP_LABEL = String(import.meta.env.VITE_GOOGLE_ADS_SIGNUP_LABEL ?? '').trim();
const GOOGLE_ADS_PURCHASE_LABEL = String(import.meta.env.VITE_GOOGLE_ADS_PURCHASE_LABEL ?? '').trim();

let initialized = false;

/** Funnel event name → Meta standard event (for ad optimisation). */
export const META_EVENT_MAP: Record<string, string> = {
  signup_completed: 'CompleteRegistration',
  checkout_started: 'InitiateCheckout',
  subscription_activated: 'Purchase',
};

function loadScript(src: string, id: string): void {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function initGoogleTag(): void {
  const primaryId = GOOGLE_ADS_ID || GOOGLE_TAG_ID;
  if (!primaryId) return;

  window.dataLayer = window.dataLayer || [];
  if (!window.gtag) {
    window.gtag = function (...args: unknown[]) {
      // gtag.js expects the Arguments object pushed; a plain array works too.
      window.dataLayer!.push(args);
    };
  }
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`, 'foro-gtag');
  window.gtag('js', new Date());
  if (GOOGLE_TAG_ID) window.gtag('config', GOOGLE_TAG_ID);
  if (GOOGLE_ADS_ID && GOOGLE_ADS_ID !== GOOGLE_TAG_ID) {
    window.gtag('config', GOOGLE_ADS_ID);
  }
}

function initMetaPixel(): void {
  if (!META_PIXEL_ID) return;

  if (!window.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    } as FbqFn;
    fbq.queue = [];
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    window.fbq = fbq;
    window._fbq = fbq;
  }
  loadScript('https://connect.facebook.net/en_US/fbevents.js', 'foro-meta-pixel');
  window.fbq('init', META_PIXEL_ID);
  window.fbq('track', 'PageView');
}

/** Initialises configured ad pixels. No-op when no IDs are set. Safe to call once. */
export function initAds(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  try {
    initGoogleTag();
    initMetaPixel();
  } catch {
    // Advertising measurement must never break the app.
  }
}

function sendGoogleAdsConversion(label: string, data: Record<string, unknown>): void {
  if (!GOOGLE_ADS_ID || !label || typeof window.gtag !== 'function') return;
  const params: Record<string, unknown> = {
    send_to: `${GOOGLE_ADS_ID}/${label}`,
  };
  const value = Number(data.value);
  if (Number.isFinite(value) && value > 0) params.value = value;
  if (typeof data.currency === 'string' && data.currency) params.currency = data.currency;
  window.gtag('event', 'conversion', params);
}

/** Sends a funnel event to the configured ad platforms. No-op for unmapped events/IDs. */
export function trackAdEvent(name: string, data: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const metaEvent = META_EVENT_MAP[name];
    if (metaEvent && typeof window.fbq === 'function') {
      const params: Record<string, unknown> = {};
      const value = Number(data.value);
      if (Number.isFinite(value) && value > 0) {
        params.value = value;
        params.currency = typeof data.currency === 'string' && data.currency ? data.currency : 'ZAR';
      }
      if (typeof data.tier === 'string' && data.tier) params.content_name = data.tier;
      window.fbq('track', metaEvent, params);
    }

    if (name === 'signup_completed') {
      sendGoogleAdsConversion(GOOGLE_ADS_SIGNUP_LABEL, data);
    } else if (name === 'subscription_activated') {
      sendGoogleAdsConversion(GOOGLE_ADS_PURCHASE_LABEL, data);
    }
  } catch {
    // Best-effort only.
  }
}

/** Exposed for tests: clears initialised state and mocks. */
export function __resetAdsForTests(): void {
  initialized = false;
}
