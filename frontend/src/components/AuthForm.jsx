import { useId, useRef, useState } from 'react';
import { validateAuthForm } from '../utils/authValidation.js';
import Alert from './ui/Alert.jsx';
import AppLink from './ui/AppLink.jsx';
import FormField, { inputClassName } from './ui/FormField.jsx';

const MODE_COPY = {
  login: {
    badge: 'Welcome Back',
    heading: 'Sign in to EventHub',
    subtitle: 'Sign in with your EventHub credentials to browse events and manage tickets.',
    submitLabel: 'Sign in',
    loadingLabel: 'Signing in...',
    autoComplete: 'current-password',
    passwordPlaceholder: 'Enter your password',
    switchPrompt: 'New to EventHub?',
    switchLabel: 'Create account',
    switchPath: '/register',
  },
  register: {
    badge: 'New Attendee Account',
    heading: 'Create account',
    subtitle: 'Register to discover upcoming events, reserve seats, and manage your bookings.',
    submitLabel: 'Create account',
    loadingLabel: 'Creating account...',
    autoComplete: 'new-password',
    passwordPlaceholder: 'At least 12 characters',
    passwordHint: 'Use 12 to 128 characters for your account password.',
    switchPrompt: 'Already have an account?',
    switchLabel: 'Sign in',
    switchPath: '/login',
  },
};

export default function AuthForm({ mode, onSubmit, onNavigate }) {
  const isRegister = mode === 'register';
  const copy = MODE_COPY[mode] || MODE_COPY.login;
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

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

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

  return (
    <section className="mx-auto w-full max-w-md">
      <div className="eh-glass-panel rounded-3xl border border-white/80 p-6 shadow-xl shadow-slate-900/5 ring-1 ring-slate-200/75 transition-shadow sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {copy.badge}
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{copy.heading}</h2>
          <p className="mt-1.5 text-sm text-slate-600">{copy.subtitle}</p>
        </div>

        {apiError && (
          <Alert variant="error" className="mb-5">
            {apiError}
          </Alert>
        )}

        {successMessage && (
          <Alert variant="success" className="mb-5">
            {successMessage}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <FormField label="Email address" htmlFor={emailId} error={fieldErrors.email} errorId={emailErrorId}>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError('email');
              }}
              aria-invalid={fieldErrors.email ? 'true' : undefined}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
              placeholder="you@example.com"
              className={inputClassName(Boolean(fieldErrors.email))}
            />
          </FormField>

          <FormField
            label="Password"
            htmlFor={passwordId}
            error={fieldErrors.password}
            errorId={passwordErrorId}
            hint={copy.passwordHint}
          >
            <div className="relative">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={copy.autoComplete}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearFieldError('password');
                }}
                aria-invalid={fieldErrors.password ? 'true' : undefined}
                aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
                placeholder={copy.passwordPlaceholder}
                className={inputClassName(Boolean(fieldErrors.password), 'pr-20')}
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
          </FormField>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? copy.loadingLabel : copy.submitLabel}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
          {copy.switchPrompt}{' '}
          <AppLink
            href={copy.switchPath}
            onNavigate={onNavigate}
            className="rounded font-semibold text-indigo-600 transition hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {copy.switchLabel}
          </AppLink>
        </div>
      </div>
    </section>
  );
}
