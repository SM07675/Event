const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const REGISTER_PASSWORD_MIN_LENGTH = 12;
export const LOGIN_PASSWORD_MIN_LENGTH = 1;
export const PASSWORD_MAX_LENGTH = 128;

export function validateEmail(rawEmail) {
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  if (!email) {
    return 'Email is required.';
  }
  if (!EMAIL_PATTERN.test(email)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validatePassword(password, { minLength }) {
  if (typeof password !== 'string' || password.length === 0) {
    return 'Password is required.';
  }
  const length = Array.from(password).length;
  if (length < minLength) {
    return `Password must be at least ${minLength} characters long.`;
  }
  if (length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`;
  }
  return '';
}

export function validateAuthForm(mode, { email, password }) {
  const minLength = mode === 'register' ? REGISTER_PASSWORD_MIN_LENGTH : LOGIN_PASSWORD_MIN_LENGTH;
  const errors = {};

  const emailError = validateEmail(email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validatePassword(password, { minLength });
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}
