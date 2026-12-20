import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCheck } from 'react-icons/lu';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { isGoogleSocialSignInEnabled } from '@/config/socialAuth';
import { authService, type AuthMethodsResponse } from '@/services/authService';
import useThemeStore from '@/stores/state/ThemeStore';

export function PreferencesSettingsTab() {
  const darkMode = useThemeStore((s) => s.theme === 'dark');
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const googleEnabled = isGoogleSocialSignInEnabled();
  const [methods, setMethods] = useState<AuthMethodsResponse | null>(null);
  const [methodsLoading, setMethodsLoading] = useState(googleEnabled);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

  useEffect(() => {
    if (!googleEnabled) return;
    let cancelled = false;
    authService
      .getAuthMethods()
      .then((result) => {
        if (!cancelled) setMethods(result);
      })
      .catch(() => {
        // Best-effort: keep the card usable and let Connect surface errors.
      })
      .finally(() => {
        if (!cancelled) setMethodsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [googleEnabled]);

  async function handleLinkGoogle(idToken: string) {
    if (linkingGoogle) return;
    setLinkingGoogle(true);
    try {
      await authService.linkGoogle(idToken);
      const next = await authService.getAuthMethods();
      setMethods(next);
      toast.success('Google account connected');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect Google');
    } finally {
      setLinkingGoogle(false);
    }
  }

  const googleIdentity = methods?.providers.find((provider) => provider.provider === 'google');

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-1">
        Preferences
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
        Customize your experience.
      </p>

      <div className="space-y-4">
        {/* Dark Mode Toggle */}
        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-slate-700">
          <div>
            <p className="font-medium text-slate-800 dark:text-slate-100">Dark Mode</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Switch between light and dark theme
            </p>
          </div>
          <button
            onClick={toggleTheme}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              darkMode ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                darkMode ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Currency */}
        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-slate-700">
          <div>
            <p className="font-medium text-slate-800 dark:text-slate-100">Currency</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Default currency for invoices and statements
            </p>
          </div>
          <span className="text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-lg">
            ZAR (Rand)
          </span>
        </div>

        {/* Date Format */}
        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-slate-700">
          <div>
            <p className="font-medium text-slate-800 dark:text-slate-100">Date Format</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              How dates are displayed
            </p>
          </div>
          <span className="text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-lg">
            DD/MM/YYYY
          </span>
        </div>

        {/* Time Zone */}
        <div className="flex items-center justify-between py-3">
          <div>
            <p className="font-medium text-slate-800 dark:text-slate-100">Time Zone</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your local time zone
            </p>
          </div>
          <span className="text-sm text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-lg">
            Africa/Johannesburg (SAST)
          </span>
        </div>
      </div>

      <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">
        Additional preference options will be available in a future update.
      </p>
      </div>

      {googleEnabled ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-1">
            Sign-in methods
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            Connect your Google account to sign in to Foro with one click.
          </p>

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-800 dark:text-slate-100">Google</p>
                <p
                  className="text-sm text-slate-500 dark:text-slate-400"
                  data-testid="google-connected-status"
                >
                  {methodsLoading
                    ? 'Checking connection…'
                    : googleIdentity
                      ? `Connected${googleIdentity.email ? ` as ${googleIdentity.email}` : ''}`
                      : 'Not connected'}
                </p>
              </div>
              {!methodsLoading && googleIdentity ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <LuCheck size={13} aria-hidden />
                  Connected
                </span>
              ) : null}
            </div>

            {!methodsLoading && !googleIdentity ? (
              <div className="mt-4 max-w-xs">
                <GoogleSignInButton
                  onCredential={handleLinkGoogle}
                  text="continue_with"
                  disabled={linkingGoogle}
                  testID="connect-google-button"
                />
              </div>
            ) : null}
          </div>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Already have an account with a password using the same email? Sign in with your
            password first, then connect Google here.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export default PreferencesSettingsTab;
