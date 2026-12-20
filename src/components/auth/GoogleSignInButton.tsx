import { useEffect, useRef, useState } from 'react';
import { getGoogleClientId, isGoogleSocialSignInEnabled } from '@/config/socialAuth';
import useThemeStore from '@/stores/state/ThemeStore';

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityServices {
  accounts?: {
    id?: {
      initialize: (config: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        ux_mode?: 'popup' | 'redirect';
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          type?: 'standard' | 'icon';
          theme?: 'outline' | 'filled_blue' | 'filled_black';
          size?: 'large' | 'medium' | 'small';
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
          shape?: 'rectangular' | 'pill' | 'circle' | 'square';
          logo_alignment?: 'left' | 'center';
          width?: number;
        },
      ) => void;
      cancel?: () => void;
    };
  };
}

function getGoogleIdentityServices(): GoogleIdentityServices | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { google?: GoogleIdentityServices }).google;
}

let gisLoadPromise: Promise<void> | null = null;

/** Loads Google Identity Services once per page. */
export function loadGoogleIdentityServices(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google sign-in is only available in a browser'));
  }
  if (getGoogleIdentityServices()?.accounts?.id) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement('script');
    const onLoad = () => {
      if (getGoogleIdentityServices()?.accounts?.id) resolve();
      else reject(new Error('Google sign-in did not initialize'));
    };
    const onError = () => {
      gisLoadPromise = null;
      script.remove();
      reject(new Error('Failed to load Google sign-in'));
    };

    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!existing) {
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return gisLoadPromise;
}

export interface GoogleSignInButtonProps {
  onCredential: (idToken: string) => void | Promise<void>;
  text?: 'signin_with' | 'signup_with' | 'continue_with';
  disabled?: boolean;
  className?: string;
  testID?: string;
}

/**
 * Official Google Identity Services button. Renders into a measured container
 * so the iframe width matches the auth card on mobile and desktop, and follows
 * the active light/dark theme. Hidden when VITE_GOOGLE_CLIENT_ID is unset.
 */
export function GoogleSignInButton({
  onCredential,
  text = 'continue_with',
  disabled = false,
  className = '',
  testID = 'google-sign-in-button',
}: GoogleSignInButtonProps) {
  const enabled = isGoogleSocialSignInEnabled();
  const clientId = getGoogleClientId();
  const theme = useThemeStore((s) => s.theme);
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!enabled || !clientId) return;
    const container = containerRef.current;
    if (!container) return;

    let active = true;
    let resizeObserver: ResizeObserver | null = null;
    let lastWidth = 0;

    const render = () => {
      const googleId = getGoogleIdentityServices()?.accounts?.id;
      if (!active || !googleId || !containerRef.current) return;
      const width = Math.min(
        400,
        Math.max(200, Math.floor(containerRef.current.clientWidth || 320)),
      );
      if (width === lastWidth && containerRef.current.childElementCount > 0) return;
      lastWidth = width;
      containerRef.current.innerHTML = '';
      googleId.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            void onCredentialRef.current(response.credential);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
        ux_mode: 'popup',
      });
      googleId.renderButton(containerRef.current, {
        type: 'standard',
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        text,
        shape: 'rectangular',
        logo_alignment: 'left',
        width,
      });
    };

    void loadGoogleIdentityServices()
      .then(() => {
        if (!active) return;
        render();
        setStatus('ready');
        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          resizeObserver = new ResizeObserver(() => render());
          resizeObserver.observe(containerRef.current);
        }
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => {
      active = false;
      resizeObserver?.disconnect();
      if (containerRef.current) containerRef.current.innerHTML = '';
      getGoogleIdentityServices()?.accounts?.id?.cancel?.();
    };
  }, [enabled, clientId, text, theme]);

  if (!enabled) return null;

  return (
    <div className={className} data-testid={testID}>
      <div
        ref={containerRef}
        className={`flex min-h-[44px] w-full justify-center ${
          disabled ? 'pointer-events-none opacity-50' : ''
        }`}
        aria-busy={status === 'loading' || disabled}
      />
      {status === 'loading' ? (
        <span className="sr-only" role="status">
          Loading Google sign-in…
        </span>
      ) : null}
      {status === 'error' ? (
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Google sign-in is temporarily unavailable. Use email and password instead.
        </p>
      ) : null}
    </div>
  );
}
