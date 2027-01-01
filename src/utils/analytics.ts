/**
 * Lightweight funnel analytics on top of the first-party Owlee tracker.
 *
 * `index.html` loads `https://owlee.bobosoftware.co.za/data.js`, which exposes
 * `window.owleeEvent(name, data)` and auto-tracks SPA pageviews. This module adds
 * named funnel events, first/last-touch campaign attribution and a small queue for
 * events fired before the tracker script has loaded.
 *
 * Keep payloads free of PII (no emails, names, tokens or document contents) — only
 * event names, tier/plan/page identifiers, counts and UTM/referrer attribution.
 */

import { trackAdEvent } from './ads';

export type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    owleeEvent?: (name: string, data?: Record<string, unknown>) => void;
  }
}

const ATTRIBUTION_KEY = 'foro_attribution_v1';
const UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
  'fbclid',
] as const;

type Attribution = Partial<Record<(typeof UTM_KEYS)[number] | 'referrer' | 'landing_page', string>>;

interface QueuedEvent {
  name: string;
  data: Record<string, unknown>;
}

const queue: QueuedEvent[] = [];
const MAX_QUEUE = 50;

function safeStorageGet(storage: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(storage: 'localStorage' | 'sessionStorage', key: string, value: string): void {
  try {
    window[storage].setItem(key, value);
  } catch {
    // Private mode / storage disabled — analytics must never break the UI.
  }
}

function readStoredAttribution(): Attribution {
  const raw = safeStorageGet('localStorage', ATTRIBUTION_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Attribution) : {};
  } catch {
    return {};
  }
}

function externalReferrer(): string | undefined {
  if (typeof document === 'undefined' || !document.referrer) return undefined;
  try {
    const referrerUrl = new URL(document.referrer);
    if (referrerUrl.hostname === window.location.hostname) return undefined;
    return `${referrerUrl.hostname}${referrerUrl.pathname === '/' ? '' : referrerUrl.pathname}`;
  } catch {
    return undefined;
  }
}

/**
 * Stores campaign attribution. A URL carrying UTM/click IDs replaces the stored
 * record (last campaign touch wins); otherwise the first landing referrer/path is kept.
 */
export function captureAttribution(): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const incoming: Attribution = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) incoming[key] = value.slice(0, 200);
  }

  if (Object.keys(incoming).length > 0) {
    const record: Attribution = {
      ...incoming,
      landing_page: window.location.pathname,
    };
    const referrer = externalReferrer();
    if (referrer) record.referrer = referrer;
    safeStorageSet('localStorage', ATTRIBUTION_KEY, JSON.stringify(record));
    return;
  }

  if (Object.keys(readStoredAttribution()).length === 0) {
    const record: Attribution = { landing_page: window.location.pathname };
    const referrer = externalReferrer();
    if (referrer) record.referrer = referrer;
    safeStorageSet('localStorage', ATTRIBUTION_KEY, JSON.stringify(record));
  }
}

export function getAttribution(): Attribution {
  return readStoredAttribution();
}

function compactProps(props: AnalyticsProps): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out;
}

/** Sends a custom event to Owlee with attribution attached. Never throws. */
export function trackEvent(name: string, props: AnalyticsProps = {}): void {
  if (typeof window === 'undefined') return;
  try {
    captureAttribution();
    const data: Record<string, unknown> = {
      ...compactProps(getAttribution()),
      ...compactProps(props),
    };
    trackAdEvent(name, data);
    if (typeof window.owleeEvent === 'function') {
      flushQueue();
      window.owleeEvent(name, data);
    } else {
      queue.push({ name, data });
      if (queue.length > MAX_QUEUE) queue.shift();
    }
  } catch {
    // Best-effort only.
  }
}

/** Fires an event at most once per browser session for the given key. */
export function trackOnce(key: string, name: string, props: AnalyticsProps = {}): void {
  if (typeof window === 'undefined') return;
  const storageKey = `foro_evt_${key}`;
  if (safeStorageGet('sessionStorage', storageKey)) return;
  safeStorageSet('sessionStorage', storageKey, '1');
  trackEvent(name, props);
}

function flushQueue(): void {
  if (typeof window.owleeEvent !== 'function') return;
  while (queue.length > 0) {
    const next = queue.shift()!;
    try {
      window.owleeEvent(next.name, next.data);
    } catch {
      // Drop and continue — analytics must never break the app.
    }
  }
}

/** Call once at app boot: captures attribution and flushes any early queued events. */
export function initAnalytics(): void {
  if (typeof window === 'undefined') return;
  captureAttribution();
  if (typeof window.owleeEvent === 'function') {
    flushQueue();
    return;
  }
  window.addEventListener(
    'load',
    () => {
      try {
        captureAttribution();
        flushQueue();
      } catch {
        // ignore
      }
    },
    { once: true },
  );
}

/** Exposed for tests only. */
export function __resetAnalyticsForTests(): void {
  queue.length = 0;
}
