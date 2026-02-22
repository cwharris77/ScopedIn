/**
 * Maps Supabase auth errors to user-friendly messages.
 */
export function friendlyAuthError(error: unknown): string {
  const message: string =
    (error && typeof error === 'object' && 'message' in error
      ? String((error as { message?: unknown }).message)
      : '') || '';

  if (message.includes('Network request failed') || message.includes('fetch')) {
    return 'Unable to connect. Please check your internet connection and try again.';
  }

  if (message.includes('Invalid login credentials') || message.includes('invalid_credentials')) {
    return 'Incorrect email or password.';
  }

  if (message.includes('Email not confirmed')) {
    return 'Please confirm your email before signing in.';
  }

  if (message.includes('User already registered')) {
    return 'An account with this email already exists.';
  }

  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }

  if (message.includes('Password should be')) {
    return 'Password must be at least 6 characters.';
  }

  return 'Something went wrong. Please try again.';
}
