import { useState, useEffect, FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { isGoogleSocialSignInEnabled } from '@/config/socialAuth';
import { authService } from '../../services/authService';
import useAuthStore from '../../stores/data/AuthStore';
import { trackEvent, trackOnce } from '@/utils/analytics';

export const PENDING_REGISTRATION_KEY = 'foro_pending_registration';

export function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { from?: { pathname: string }; email?: string } | null;
  const stateFrom = locationState?.from?.pathname;
  const invitedEmail = locationState?.email?.trim() ?? '';
  const returnTo = new URLSearchParams(location.search).get('returnTo') ?? undefined;
  const from = stateFrom ?? returnTo;

  const queryName = new URLSearchParams(location.search).get('name')?.trim() ?? '';
  const [name, setName] = useState(queryName);
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState(invitedEmail);
  const emailLocked = invitedEmail.length > 0;
  const [localError, setLocalError] = useState('');

  // Use store state
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const sessionUser = useAuthStore((s) => s.sessionUser);
  const accessToken = useAuthStore((s) => s.accessToken);
  const clearError = useAuthStore((s) => s.clearError);

  const isAuthenticated = !!(sessionUser?.accessToken || accessToken);
  const googleEnabled = isGoogleSocialSignInEnabled();

  // Redirect if already signed in
  useEffect(() => {
    if (isAuthenticated) {
      if (sessionUser?.requiresPasswordSetup) {
        navigate('/setup-password', { replace: true });
      } else {
        navigate(from ?? '/app', { replace: true });
      }
    }
  }, [isAuthenticated, sessionUser?.requiresPasswordSetup, navigate, from]);

  // Clear errors on unmount
  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  useEffect(() => {
    trackOnce('signup_started', 'signup_started', { page: 'register' });
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError('');
    clearError();

    if (!name.trim() || !email.trim()) {
      setLocalError('Please fill in your name and email');
      return;
    }

    try {
      const pending = {
        name: name.trim(),
        lastName: lastName.trim() || undefined,
        email: email.trim().toLowerCase(),
        from,
      };
      await authService.register({
        name: pending.name,
        last_name: pending.lastName,
        email: pending.email,
      });
      window.sessionStorage.setItem(PENDING_REGISTRATION_KEY, JSON.stringify(pending));
      trackEvent('signup_otp_requested', { method: 'email' });
      toast.success('Verification code sent');
      navigate('/verify-otp', { state: pending });
    } catch (err: unknown) {
      // Error is already set in the store by authService
      const message = err instanceof Error ? err.message : 'Registration failed';
      toast.error(message);
    }
  };

  const handleGoogleCredential = async (idToken: string) => {
    if (isLoading) return;
    setLocalError('');
    clearError();

    try {
      await authService.loginWithGoogle(idToken);
      trackEvent('signup_completed', { method: 'google' });
      toast.success('Signed in with Google');
      navigate(from ?? '/onboard', { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Google sign-up failed';
      toast.error(message);
    }
  };

  const displayError = localError || error;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4 py-12">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white no-underline"
          >
            <img src="/favicon.png" alt="" className="h-10 w-10 rounded-lg object-contain" />
            Foro
          </Link>
          <h2 className="mt-4 text-xl font-semibold text-slate-800 dark:text-slate-100">
            Create your account
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            We&apos;ll email you a 6-digit code to verify your address.
          </p>
        </div>

        {googleEnabled ? (
          <div className="space-y-4">
            <GoogleSignInButton
              onCredential={handleGoogleCredential}
              text="signup_with"
              disabled={isLoading}
            />
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                or sign up with email
              </span>
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          {displayError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3">
              <p className="text-sm text-red-700 dark:text-red-400">{displayError}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                First name
              </label>
              <input
                id="name"
                type="text"
                autoComplete="given-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="John"
              />
            </div>
            <div>
              <label
                htmlFor="lastName"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Last name
              </label>
              <input
                id="lastName"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                disabled={isLoading}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                placeholder="Doe"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              readOnly={emailLocked}
              disabled={isLoading || emailLocked}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="you@example.com"
            />
            {emailLocked && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                This email is set by your team invite.
              </p>
            )}
          </div>

          <p className="rounded-lg border border-slate-200 bg-white/60 p-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
            You&apos;ll verify your email with a one-time code, then choose a password.
          </p>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                Sending code…
              </>
            ) : (
              'Send verification code'
            )}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link
            to={from ? `/login?returnTo=${encodeURIComponent(from)}` : '/login'}
            className="font-medium text-slate-900 dark:text-slate-100 hover:underline"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
