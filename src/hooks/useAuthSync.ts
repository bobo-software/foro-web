// src/hooks/useAuthSync.ts

import { useEffect } from 'react';
import useAuthStore from '../stores/data/AuthStore';
import { API_CONFIG } from '../config/api.config';
import { TokenManager } from '../services/TokenManager';

/**
 * Keep auth state synchronized across browser tabs
 * When user logs out in one tab, all tabs will be logged out
 */
export function useAuthSync() {
  const logout = useAuthStore((s) => s.logout);
  const verifySession = useAuthStore((s) => s.verifySession);

  useEffect(() => {
    /** Access token inside the Zustand-persisted auth blob. */
    const persistedAccessToken = (value: string | null): string | null => {
      if (!value) return null;
      try {
        const parsed = JSON.parse(value) as {
          state?: {
            accessToken?: string | null;
            sessionUser?: { accessToken?: string | null } | null;
          };
        };
        return parsed.state?.accessToken ?? parsed.state?.sessionUser?.accessToken ?? null;
      } catch {
        return null;
      }
    };

    const handleStorageChange = (event: StorageEvent) => {
      // Check if auth storage changed
      if (event.key === API_CONFIG.authStorageKey) {
        if (event.newValue === null) {
          // Storage cleared (logout in another tab)
          TokenManager.clearAll();
          useAuthStore.setState({
            sessionUser: null,
            accessToken: null,
            isLoading: false,
            error: null,
            requiresOtpVerification: false,
          });
        } else if (event.oldValue !== event.newValue) {
          // The persisted sessionUser object is rewritten by verifySession even
          // when the credential is unchanged. Only re-verify when the actual
          // access token changed, otherwise two tabs ping-pong forever.
          const nextToken = persistedAccessToken(event.newValue);
          const currentToken =
            TokenManager.getAccessToken() || useAuthStore.getState().accessToken;
          if (!nextToken || nextToken !== currentToken) {
            verifySession();
          }
        }
      }

      // Check if token directly changed
      if (event.key === API_CONFIG.tokenStorageKey) {
        if (event.newValue === null) {
          // Token removed in another tab
          TokenManager.clearAll();
          useAuthStore.setState({
            sessionUser: null,
            accessToken: null,
            isLoading: false,
            error: null,
            requiresOtpVerification: false,
          });
        } else if (event.oldValue !== event.newValue && event.newValue) {
          // Ignore re-writes of the token we already hold.
          if (event.newValue === TokenManager.getAccessToken()) return;
          // Token changed - sync TokenManager and verify
          TokenManager.setAccessToken(event.newValue);
          verifySession();
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [logout, verifySession]);
}

export default useAuthSync;
