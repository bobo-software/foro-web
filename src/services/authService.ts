/**
 * Auth Service
 * Register/login/logout against foro-api's JWT auth (`/api/v1/auth/*`).
 */

import { foroApiClient } from '../backend';
import useAuthStore from '../stores/data/AuthStore';
import { TokenManager } from './TokenManager';
import { API_CONFIG } from '../config/api.config';
import type { SessionUser } from '../types/Types';

export interface RegisterPayload {
  name: string;
  last_name?: string;
  email: string;
  phone?: string;
}

export interface RegistrationOtpResponse {
  method: string;
  destination: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

interface ApiUser {
  id: number;
  name: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  isSuperAdmin?: boolean;
  requiresPasswordSetup?: boolean;
}

export interface AuthTokensResponse {
  user: ApiUser;
  accessToken: string;
  /** Kept optional: browsers receive the refresh token via an HttpOnly cookie. */
  refreshToken?: string;
}

export interface AuthIdentity {
  provider: 'google' | 'apple';
  email: string | null;
  linkedAt: string | null;
}

export interface AuthMethodsResponse {
  hasPassword: boolean;
  providers: AuthIdentity[];
}

function normalizeGoogleAuthError(err: unknown, fallback: string): string {
  const raw = err instanceof Error && err.message ? err.message : fallback;
  if (raw.includes('Settings → Security')) {
    return "Google isn't connected to this account yet. Sign in with your password, then connect Google under Settings → Preferences → Sign-in methods.";
  }
  return raw;
}

function mapApiUserToSessionUser(payload: AuthTokensResponse): SessionUser {
  const { user, accessToken } = payload;
  const fullName = [user.name, user.lastName].filter(Boolean).join(' ').trim() || user.name;

  return {
    id: user.id,
    email: user.email ?? '',
    accessToken,
    name: fullName,
    full_name: fullName,
    first_name: user.name,
    last_name: user.lastName ?? undefined,
    phone: user.phone,
    isSuperAdmin: user.isSuperAdmin ?? false,
    requiresPasswordSetup: user.requiresPasswordSetup === true,
  };
}

/** Stores tokens and signs the user into the auth store from a foro-api auth payload. */
export function applyAuthSession(payload: AuthTokensResponse): SessionUser {
  const sessionUser = mapApiUserToSessionUser(payload);
  TokenManager.setAccessToken(payload.accessToken);
  // Browsers keep the refresh token in an HttpOnly cookie; clear any legacy
  // localStorage copy left over from before the cookie migration.
  TokenManager.clearRefreshToken();
  useAuthStore.getState().login(sessionUser);
  return sessionUser;
}

/**
 * foro-api has no OTP/email-verification flow (unlike the old Skaftin backend).
 * Kept as `false` so callers built around this flag keep working unchanged.
 */
export function authPayloadNeedsOtpVerification(): boolean {
  return false;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<RegistrationOtpResponse> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<RegistrationOtpResponse>(
        API_CONFIG.endpoints.register,
        {
          name: payload.name,
          lastName: payload.last_name,
          email: payload.email,
          phone: payload.phone,
        },
      );
      if (!response.data?.method) {
        throw new Error('Invalid register response');
      }

      store.setLoading(false);
      return response.data;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  async verifyRegistrationOtp(email: string, otp: string): Promise<SessionUser> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<AuthTokensResponse>(
        API_CONFIG.endpoints.verifyRegistrationOtp,
        { email: email.trim(), otp: otp.trim() },
      );
      if (!response.data?.user || !response.data?.accessToken) {
        throw new Error('Invalid verification response');
      }

      const sessionUser = applyAuthSession(response.data);
      store.setLoading(false);
      return sessionUser;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Verification failed';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  /** Sets the first password after OTP verification and accepts the fresh session. */
  async setPassword(newPassword: string): Promise<SessionUser> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<AuthTokensResponse>(
        API_CONFIG.endpoints.setPassword,
        { newPassword },
      );
      if (!response.data?.user || !response.data?.accessToken) {
        throw new Error('Invalid password setup response');
      }

      const sessionUser = applyAuthSession(response.data);
      store.setLoading(false);
      return sessionUser;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to set password';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  async login(payload: LoginPayload): Promise<SessionUser> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<AuthTokensResponse>(API_CONFIG.endpoints.login, {
        email: payload.username,
        password: payload.password,
      });
      if (!response.data?.user || !response.data?.accessToken) {
        throw new Error('Invalid login response');
      }

      const sessionUser = applyAuthSession(response.data);
      store.setLoading(false);
      return sessionUser;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  async loginWithGoogle(idToken: string): Promise<SessionUser> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<AuthTokensResponse>(API_CONFIG.endpoints.google, {
        idToken,
      });
      if (!response.data?.user || !response.data?.accessToken) {
        throw new Error('Invalid Google sign-in response');
      }

      const sessionUser = applyAuthSession(response.data);
      store.setLoading(false);
      return sessionUser;
    } catch (err: unknown) {
      const message = normalizeGoogleAuthError(err, 'Google sign-in failed');
      const friendly = new Error(message, { cause: err });
      store.setError(message);
      store.setLoading(false);
      throw friendly;
    }
  },

  async getAuthMethods(): Promise<AuthMethodsResponse> {
    const response = await foroApiClient.get<AuthMethodsResponse>(API_CONFIG.endpoints.identities);
    if (!response.data) {
      throw new Error('Invalid account methods response');
    }
    return response.data;
  },

  async linkGoogle(idToken: string): Promise<void> {
    await foroApiClient.post(API_CONFIG.endpoints.googleLink, { idToken });
  },

  logout(): void {
    void useAuthStore.getState().logout();
  },

  /**
   * Three-step OTP reset flow on foro-api:
   *   forgot-password (emails a 6-digit code, valid 15 min)
   *   → verify-forgot-password-otp (exchanges the code for a reset token)
   *   → reset-password (writes the new bcrypt hash and revokes all refresh tokens).
   *
   * Forgot-password answers 404 when no active account exists for the email, so
   * the page can tell the user instead of silently pretending a mail went out.
   */
  async forgotPassword(email: string): Promise<void> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      await foroApiClient.post(API_CONFIG.endpoints.forgotPassword, { email: email.trim() });
      store.setLoading(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send reset code';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  async verifyForgotPasswordOtp(email: string, otp: string): Promise<{ reset_token: string }> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      const response = await foroApiClient.post<{ resetToken: string; expiresInMinutes: number }>(
        API_CONFIG.endpoints.verifyForgotPasswordOtp,
        { email: email.trim(), otp: otp.trim() },
      );
      if (!response.data?.resetToken) {
        throw new Error('Invalid or expired code');
      }
      store.setLoading(false);
      return { reset_token: response.data.resetToken };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid or expired code';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  async resetPasswordWithToken(email: string, resetToken: string, newPassword: string): Promise<void> {
    const store = useAuthStore.getState();
    store.setLoading(true);
    store.clearError();

    try {
      await foroApiClient.post(API_CONFIG.endpoints.resetPassword, {
        email: email.trim(),
        resetToken,
        newPassword,
      });
      store.setLoading(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reset password';
      store.setError(message);
      store.setLoading(false);
      throw err;
    }
  },

  /**
   * Signup now uses the email OTP flow:
   *   register → verify-registration-otp → set-password (authenticated).
   * The legacy userId-based helpers below are kept only so old imports fail
   * at runtime with a clear message instead of silently bypassing verification.
   */
  async verifyOtp(_userId: number, _otp: string): Promise<never> {
    throw new Error('Use verifyRegistrationOtp(email, otp) for registration verification.');
  },

  async resendOtp(_userId: number, _method: 'email' | 'sms' = 'email'): Promise<never> {
    throw new Error('Use register(payload) to resend a registration code.');
  },

  getUser(): SessionUser | null {
    return useAuthStore.getState().sessionUser;
  },

  isAuthenticated(): boolean {
    const state = useAuthStore.getState();
    return !!(state.sessionUser?.accessToken || state.accessToken);
  },

  getToken(): string | null {
    return TokenManager.getAccessToken();
  },

  async verifySession(): Promise<boolean> {
    return useAuthStore.getState().verifySession();
  },
};
