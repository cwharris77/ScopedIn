'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import Link from 'next/link';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useState } from 'react';
import { SiGithub, SiGoogle } from 'react-icons/si';

export default function SignupForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(friendlyAuthError(error));
      setLoading(false);
      return;
    }

    // Empty identities means the email is already registered (Supabase anti-enumeration).
    // Fall back to magic link so the user actually receives an email.
    if (data.user && data.user.identities?.length === 0) {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (otpError) {
        setError(friendlyAuthError(otpError));
        setLoading(false);
        return;
      }
    }

    posthog.capture(POSTHOG_EVENTS.USER_SIGNED_UP, {
      method: 'email',
      user_id: data.user?.id,
    });

    setSuccess(true);
    setLoading(false);
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    posthog.capture(POSTHOG_EVENTS.USER_SIGNED_UP, { method: provider });
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md rounded-xl bg-background-secondary p-8 text-center">
          <h1 className="pageheader mb-2">
            Scoped<span className="text-primary">In</span>
          </h1>
          <h2 className="text-xl font-semibold text-white mt-6 mb-4">Check your email</h2>
          <p className="text-text-muted">
            We sent a confirmation link to <strong className="text-white">{email}</strong>. Click
            the link to activate your account.
          </p>
          <Link
            href="/login"
            className="inline-block mt-6 text-primary hover:text-primary-light underline underline-offset-2 transition">
            Back to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-xl bg-background-secondary p-8">
        <h1 className="pageheader mb-2">
          Scoped<span className="text-primary">In</span>
        </h1>
        <p className="text-text-muted mb-8">Create your account</p>

        <form onSubmit={handleSignup} className="space-y-4">
          <label htmlFor="signup-email" className="sr-only">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          <label htmlFor="signup-password" className="sr-only">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            name="new-password"
            autoComplete="new-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          <label htmlFor="signup-confirm" className="sr-only">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type="password"
            name="confirm-password"
            autoComplete="new-password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {error && <p className="text-danger text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary p-3 text-white font-semibold hover:bg-primary-dark transition disabled:opacity-50">
            {loading ? 'Creating account…' : 'Sign Up'}
          </button>
        </form>

        <div className="my-6 flex items-center gap-4">
          <div className="flex-1 border-t border-border" />
          <span className="text-text-muted text-sm">or</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleOAuth('google')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border p-3 text-white hover:bg-background-tertiary transition">
            <SiGoogle size={20} />
            Continue with Google
          </button>
          <button
            onClick={() => handleOAuth('github')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border p-3 text-white hover:bg-background-tertiary transition">
            <SiGithub size={20} />
            Continue with GitHub
          </button>
        </div>

        <p className="mt-6 text-center text-text-muted text-sm">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-primary hover:text-primary-light underline underline-offset-2 transition">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
