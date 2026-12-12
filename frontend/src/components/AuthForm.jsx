import { useId, useRef, useState } from 'react';
import { validateAuthForm } from '../utils/authValidation.js';

export default function AuthForm({ mode, onSubmit, onNavigate }) {
  const isRegister = mode === 'register';
  const emailId = useId();
  const passwordId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const validationErrors = validateAuthForm(mode, { email, password });
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setApiError('');
      setSuccessMessage('');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setApiError('');
    setSuccessMessage('');

    try {
      const result = await onSubmit({ email: email.trim(), password });
      if (isRegister && result?.message) {
        setSuccessMessage(result.message);
        setPassword('');
      }
    } catch (error) {
      setApiError(error?.message || 'Unable to process your request. Please try again.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSwitchMode = (event) => {
    event.preventDefault();
    onNavigate(isRegister ? '/login' : '/register');
  };

  return (
    <section className="mx-auto w-full max-w-md">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/50 sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {isRegister ? 'New Attendee Account' : 'Welcome Back'}
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
            {isRegister ? 'Create account' : 'Sign in to EventHub'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {isRegister
              ? 'Register to discover upcoming events, reserve seats, and manage your bookings.'
              : 'Sign in with your EventHub credentials to browse events and manage tickets.'}
          </p>
        </div>

        {apiError && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {apiError}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label htmlFor={emailId} className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }));
                }
              }}
              aria-invalid={fieldErrors.email ? 'true' : undefined}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              placeholder="you@example.com"
              className={`mt-1.5 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:outline-none focus:ring-2 ${
                fieldErrors.email
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
              }`}
            />
            {fieldErrors.email && (
              <p id={emailErrorId} className="mt-1.5 text-sm text-rose-600">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={passwordId} className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
                aria-invalid={fieldErrors.password ? 'true' : undefined}
                aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
                placeholder={isRegister ? 'At least 12 characters' : 'Enter your password'}
                className={`block w-full rounded-xl border bg-white py-2.5 pl-3.5 pr-20 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:outline-none focus:ring-2 ${
                  fieldErrors.password
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-1.5 right-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {isRegister && (
              <p className="mt-1.5 text-xs text-slate-500">Use 12 to 128 characters for your account password.</p>
            )}
            {fieldErrors.password && (
              <p id={passwordErrorId} className="mt-1.5 text-sm text-rose-600">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? isRegister
                ? 'Creating account...'
                : 'Signing in...'
              : isRegister
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <a
                href="/login"
                onClick={handleSwitchMode}
                className="font-semibold text-indigo-600 transition hover:text-indigo-700"
              >
                Sign in
              </a>
            </>
          ) : (
            <>
              New to EventHub?{' '}
              <a
                href="/register"
                onClick={handleSwitchMode}
                className="font-semibold text-indigo-600 transition hover:text-indigo-700"
              >
                Create account
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
