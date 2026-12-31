import { useState, useEffect, FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { authService } from '../../services/authService';
import { PENDING_REGISTRATION_KEY } from './Register';
import useAuthStore from '../../stores/data/AuthStore';
import { trackEvent } from '@/utils/analytics';

interface PendingRegistration {
  name: string;
  lastName?: string;
  email: string;
  from?: string;
}

function readPendingRegistration(): PendingRegistration | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(PENDING_REGISTRATION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingRegistration;
    return parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

export function VerifyOtp() {
  const navigate = useNavigate();
  const location = useLocation();

  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const state = location.state as PendingRegistration | null;
  const [pending] = useState<PendingRegistration | null>(() => {
    const stored = readPendingRegistration();
    if (state?.email) return state;
    return stored;
  });
  const email = pending?.email ?? '';

  const [otp, setOtp] = useState('');
  const [resendLoading, setResendLoading] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate('/register', { replace: true });
    }
  }, [email, navigate]);

  // Clear error on unmount
  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  if (!email || !pending) {
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) {
      toast.error('Please enter the 6-digit verification code');
      return;
    }

    clearError();

    try {
      const verifiedUser = await authService.verifyRegistrationOtp(email, otp.trim());
      window.sessionStorage.removeItem(PENDING_REGISTRATION_KEY);
      trackEvent('signup_completed', {
        method: 'email',
        needs_password: Boolean(verifiedUser.requiresPasswordSetup),
      });
      toast.success('Email verified');
      if (verifiedUser.requiresPasswordSetup) {
        navigate('/setup-password', { replace: true, state: { from: pending.from } });
      } else {
        navigate(pending.from ?? '/onboard', { replace: true });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Verification failed';
      toast.error(message);
    }
  };

  const handleResend = async () => {
    setResendLoading(true);
    clearError();
    try {
      const result = await authService.register({
        name: pending.name,
        last_name: pending.lastName,
        email,
      });
      toast.success(`A new code has been sent to ${result.destination}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to resend';
      toast.error(message);
    } finally {
      setResendLoading(false);
    }
  };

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
            Verify your email
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            We sent a 6-digit code to{' '}
            <strong className="text-slate-700 dark:text-slate-200">{email}</strong>. Enter it below
            to finish creating your account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3">
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          <div>
            <label
              htmlFor="otp"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Verification code
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              disabled={isLoading}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2.5 text-slate-900 dark:text-slate-100 text-center text-lg tracking-widest focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="000000"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || otp.length !== 6}
            className="w-full rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2.5 font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/30 border-t-white" />
                Verifying…
              </>
            ) : (
              'Verify email'
            )}
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resendLoading || isLoading}
            className="w-full text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 disabled:opacity-50 transition"
          >
            {resendLoading ? 'Sending…' : 'Send a new code'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          <Link to="/register" className="font-medium text-slate-900 dark:text-slate-100 hover:underline">
            Use a different email
          </Link>
          {' · '}
          <Link to="/login" className="font-medium text-slate-900 dark:text-slate-100 hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
