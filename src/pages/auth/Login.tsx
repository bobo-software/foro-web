import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRight, LuCheck, LuCircleAlert, LuEye, LuEyeOff, LuLock, LuMail } from 'react-icons/lu';
import { ThemeToggleButton } from '@/components/elements/ThemeToggleButton';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { isGoogleSocialSignInEnabled } from '@/config/socialAuth';
import { authService } from '../../services/authService';
import useAuthStore from '../../stores/data/AuthStore';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT_CLASSES =
  'w-full rounded-xl border bg-white py-3 pl-11 pr-4 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 transition focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500';

const BENEFITS = [
  'Quotes that turn into invoices in one click',
  'Payments, credit notes and live client statements',
  'Projects, expenses, purchasing and payroll in one place',
] as const;

interface FieldErrors {
  email?: string;
  password?: string;
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as { from?: { pathname: string }; email?: string } | null;
  const stateFrom = locationState?.from?.pathname;
  const returnTo = new URLSearchParams(location.search).get('returnTo') ?? undefined;
  const from = stateFrom ?? returnTo;

  const [email, setEmail] = useState(locationState?.email?.trim() ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const sessionUser = useAuthStore((s) => s.sessionUser);
  const accessToken = useAuthStore((s) => s.accessToken);
  const clearError = useAuthStore((s) => s.clearError);
  const setRememberMeStore = useAuthStore((s) => s.setRememberMe);

  const isAuthenticated = !!(sessionUser?.accessToken || accessToken);
  const googleEnabled = isGoogleSocialSignInEnabled();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate(from ?? '/app', { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  // Clear error on unmount
  useEffect(() => {
    return () => {
      clearError();
    };
  }, [clearError]);

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    if (error) clearError();
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (isLoading) return;

    const trimmedEmail = email.trim();
    const nextErrors: FieldErrors = {};
    if (!trimmedEmail) nextErrors.email = 'Enter your email address';
    else if (!EMAIL_PATTERN.test(trimmedEmail)) nextErrors.email = 'Enter a valid email address';
    if (!password) nextErrors.password = 'Enter your password';

    setFieldErrors(nextErrors);
    if (nextErrors.email || nextErrors.password) {
      if (nextErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    clearError();

    try {
      await authService.login({ username: trimmedEmail, password });
      setRememberMeStore(rememberMe);
      if (!rememberMe) {
        window.sessionStorage.setItem('_fm_sess', '1');
      }
      toast.success('Welcome back');
      navigate(from ?? '/app', { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed';
      toast.error(message);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    if (isLoading) return;
    clearError();

    try {
      await authService.loginWithGoogle(idToken);
      setRememberMeStore(rememberMe);
      if (!rememberMe) {
        window.sessionStorage.setItem('_fm_sess', '1');
      }
      toast.success('Welcome back');
      navigate(from ?? '/app', { replace: true });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Google sign-in failed';
      toast.error(message);
    }
  }

  return (
    <div className="relative grid min-h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -left-24 top-16 h-96 w-96 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-10 h-96 w-96 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.07)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_80%)]" />

        <Link to="/" className="relative z-10 inline-flex w-fit items-center gap-3 text-white no-underline">
          <img
            src="/favicon.png"
            alt=""
            className="h-11 w-11 rounded-xl object-contain shadow-lg shadow-emerald-500/20"
          />
          <span className="text-2xl font-bold tracking-tight">Foro</span>
        </Link>

        <div className="relative z-10 max-w-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Built for South African businesses
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight xl:text-5xl">
            The money side of your business,{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-indigo-300 bg-clip-text text-transparent">
              in one place.
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-400">
            Create quotes, send invoices, record payments and share statements — without juggling spreadsheets.
          </p>
          <ul className="mt-8 space-y-3">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex items-start gap-3 text-sm text-slate-300">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                  <LuCheck size={12} strokeWidth={3} aria-hidden />
                </span>
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Foro</span>
          <span className="h-1 w-1 rounded-full bg-slate-700" />
          <span>by Bobo Softwares</span>
        </div>
      </aside>

      {/* Login panel */}
      <div className="relative flex min-h-screen flex-col overflow-hidden">
        <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />

        <header className="relative z-10 flex items-center justify-between p-4 sm:px-6 lg:justify-end lg:p-6">
          <Link to="/" className="inline-flex items-center gap-2 text-slate-900 no-underline dark:text-white lg:hidden">
            <img src="/favicon.png" alt="" className="h-9 w-9 rounded-lg object-contain" />
            <span className="text-xl font-bold tracking-tight">Foro</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="hidden items-center rounded-full px-3.5 py-2 text-sm font-medium text-slate-600 no-underline transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white sm:inline-flex"
            >
              Back to home
            </Link>
            <ThemeToggleButton className="rounded-full" />
          </div>
        </header>

        <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 pt-2 sm:px-6">
          <div className="w-full max-w-[420px]">
            <div className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 sm:p-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                  Welcome back
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Log in to Foro
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Enter your details to open your business dashboard.
                </p>
              </div>

              {googleEnabled ? (
                <div className="mt-7 space-y-5">
                  <GoogleSignInButton
                    onCredential={handleGoogleCredential}
                    text="continue_with"
                    disabled={isLoading}
                  />
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                    <span className="text-xs font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      or sign in with email
                    </span>
                    <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  </div>
                </div>
              ) : null}

              <form
                onSubmit={handleSubmit}
                noValidate
                className={`${googleEnabled ? 'mt-5' : 'mt-7'} space-y-5`}
              >
                {error ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    <LuCircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden />
                    <p>{error}</p>
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <LuMail
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden
                    />
                    <input
                      ref={emailRef}
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      disabled={isLoading}
                      aria-invalid={Boolean(fieldErrors.email)}
                      aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                      className={`${INPUT_CLASSES} ${
                        fieldErrors.email
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-700'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700'
                      }`}
                      placeholder="you@company.co.za"
                    />
                  </div>
                  {fieldErrors.email ? (
                    <p id="email-error" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs font-semibold text-indigo-600 no-underline transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <LuLock
                      size={17}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      aria-hidden
                    />
                    <input
                      ref={passwordRef}
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError('password');
                      }}
                      disabled={isLoading}
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                      className={`${INPUT_CLASSES} pr-11 ${
                        fieldErrors.password
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-700'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/15 dark:border-slate-700'
                      }`}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      disabled={isLoading}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-300"
                    >
                      {showPassword ? <LuEyeOff size={18} /> : <LuEye size={18} />}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <p id="password-error" className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      {fieldErrors.password}
                    </p>
                  ) : null}
                </div>

                <label
                  htmlFor="remember-me"
                  className="flex w-fit cursor-pointer select-none items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400"
                >
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading}
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600"
                  />
                  Remember me on this device
                </label>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
                >
                  {isLoading ? (
                    <>
                      <span
                        className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                        aria-hidden
                      />
                      Signing in…
                    </>
                  ) : (
                    <>
                      Log in
                      <LuArrowRight
                        size={16}
                        className="transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 border-t border-slate-200/80 pt-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
                New to Foro?{' '}
                <Link
                  to={from ? `/register?returnTo=${encodeURIComponent(from)}` : '/register'}
                  className="font-semibold text-indigo-600 no-underline transition-colors hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  Create an account
                </Link>
              </div>
            </div>

            <p className="mt-5 text-center text-xs leading-relaxed text-slate-500 dark:text-slate-500">
              By signing in you agree to our{' '}
              <Link to="/terms" className="text-slate-600 underline-offset-2 hover:underline dark:text-slate-400">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-slate-600 underline-offset-2 hover:underline dark:text-slate-400">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
