import { beforeEach, describe, expect, it, vi } from 'vitest';

const hoisted = vi.hoisted(() => ({
  login: vi.fn(),
  setLoading: vi.fn(),
  setError: vi.fn(),
  clearError: vi.fn(),
}));

vi.mock('../backend', () => ({
  foroApiClient: {
    post: vi.fn(),
    get: vi.fn(),
  },
}));

vi.mock('../stores/data/AuthStore', () => ({
  __esModule: true,
  default: { getState: () => hoisted },
}));

vi.mock('./TokenManager', () => ({
  TokenManager: {
    setAccessToken: vi.fn(),
    setRefreshToken: vi.fn(),
    getAccessToken: vi.fn(() => 'access-1'),
    clearAll: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import { authService } from './authService';
import { TokenManager } from './TokenManager';

const post = vi.mocked(foroApiClient.post);
const get = vi.mocked(foroApiClient.get);

const session = {
  user: {
    id: 7,
    name: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
    phone: null,
    isSuperAdmin: false,
  },
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
};

describe('authService Google SSO', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    hoisted.login.mockReset();
    hoisted.setLoading.mockReset();
    hoisted.setError.mockReset();
    hoisted.clearError.mockReset();
    vi.mocked(TokenManager.setAccessToken).mockReset();
    vi.mocked(TokenManager.setRefreshToken).mockReset();
  });

  it('logs in with a Google ID token and applies the returned session', async () => {
    post.mockResolvedValueOnce({ success: true, data: session });

    const user = await authService.loginWithGoogle('google-id-token');

    expect(post).toHaveBeenCalledWith('/api/v1/auth/google', { idToken: 'google-id-token' });
    expect(user.email).toBe('ada@example.com');
    expect(TokenManager.setAccessToken).toHaveBeenCalledWith('access-1');
    expect(TokenManager.setRefreshToken).toHaveBeenCalledWith('refresh-1');
    expect(hoisted.login).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, email: 'ada@example.com', name: 'Ada Lovelace' }),
    );
    expect(hoisted.setLoading).toHaveBeenLastCalledWith(false);
  });

  it('turns the backend LINK_REQUIRED message into web settings guidance', async () => {
    post.mockRejectedValueOnce(
      new Error(
        "Google isn't connected to this account yet. Sign in with your password, then connect Google in Settings → Security.",
      ),
    );

    await expect(authService.loginWithGoogle('google-id-token')).rejects.toThrow(
      'Settings → Preferences → Sign-in methods',
    );
    expect(hoisted.setError).toHaveBeenCalledWith(
      expect.stringContaining('Settings → Preferences → Sign-in methods'),
    );
    expect(hoisted.setLoading).toHaveBeenLastCalledWith(false);
  });

  it('links an authenticated Google identity and reads account methods', async () => {
    post.mockResolvedValueOnce({ success: true, data: { linked: true, provider: 'google' } });
    await authService.linkGoogle('link-token');
    expect(post).toHaveBeenCalledWith('/api/v1/auth/google/link', { idToken: 'link-token' });

    get.mockResolvedValueOnce({
      success: true,
      data: {
        hasPassword: true,
        providers: [{ provider: 'google', email: 'ada@example.com', linkedAt: null }],
      },
    });
    await expect(authService.getAuthMethods()).resolves.toMatchObject({
      hasPassword: true,
      providers: [{ provider: 'google', email: 'ada@example.com' }],
    });
  });
});
