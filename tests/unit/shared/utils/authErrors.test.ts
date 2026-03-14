import { describe, expect, it } from 'vitest';
import { friendlyAuthError } from '@shared/utils/authErrors';

describe('friendlyAuthError', () => {
  it('returns network message for "Network request failed"', () => {
    expect(friendlyAuthError({ message: 'Network request failed' })).toBe(
      'Unable to connect. Please check your internet connection and try again.'
    );
  });

  it('returns network message for "fetch failed"', () => {
    expect(friendlyAuthError({ message: 'fetch failed' })).toBe(
      'Unable to connect. Please check your internet connection and try again.'
    );
  });

  it('returns incorrect credentials message for "Invalid login credentials"', () => {
    expect(friendlyAuthError({ message: 'Invalid login credentials' })).toBe(
      'Incorrect email or password.'
    );
  });

  it('returns email not confirmed message', () => {
    expect(friendlyAuthError({ message: 'Email not confirmed' })).toBe(
      'Please confirm your email before signing in.'
    );
  });

  it('returns user already registered message', () => {
    expect(friendlyAuthError({ message: 'User already registered' })).toBe(
      'An account with this email already exists.'
    );
  });

  it('returns rate limit message for "too many requests"', () => {
    expect(friendlyAuthError({ message: 'too many requests' })).toBe(
      'Too many attempts. Please wait a moment and try again.'
    );
  });

  it('returns password validation message for "Password should be at least 6"', () => {
    expect(friendlyAuthError({ message: 'Password should be at least 6' })).toBe(
      'Password must be at least 6 characters.'
    );
  });

  it('returns session expired message for refresh_token_not_found', () => {
    expect(friendlyAuthError({ message: 'Invalid Refresh Token: Refresh Token Not Found' })).toBe(
      'Your session has expired. Please sign in again.'
    );
    expect(friendlyAuthError({ message: 'foo', code: 'refresh_token_not_found' })).toBe(
      'Your session has expired. Please sign in again.'
    );
  });

  it('returns generic message for unknown errors', () => {
    expect(friendlyAuthError({ message: 'Weird error' })).toBe(
      'Something went wrong. Please try again.'
    );
  });

  it('handles null/undefined error', () => {
    expect(friendlyAuthError(null)).toBe('Something went wrong. Please try again.');
    expect(friendlyAuthError(undefined)).toBe('Something went wrong. Please try again.');
  });
});
