import { env } from './env';

/** Whether the web build has a Google OAuth web client ID configured. */
export function isGoogleSocialSignInEnabled(): boolean {
  return Boolean(env.VITE_GOOGLE_CLIENT_ID.trim());
}

export function getGoogleClientId(): string {
  return env.VITE_GOOGLE_CLIENT_ID.trim();
}
