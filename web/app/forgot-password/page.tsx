'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import Link from 'next/link';
import { useEffect, useState } from 'react';

const RESEND_COOLDOWN_SEC = 60;

function resendLabel(loading: boolean, cooldown: number): string {
  if (loading) return 'Sending…';
  if (cooldown > 0) return `Resend in ${cooldown}s`;
  return "Didn't get it? Resend";
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const supabase = createClient();

  /* eslint-disable-next-line no-restricted-syntax -- setInterval for cooldown countdown */
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const startCooldown = () => setCooldown(RESEND_COOLDOWN_SEC);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setError('');
    setLoading(true);

    const redirectUrl = `${window.location.origin}/auth/recovery/callback`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectUrl,
    });

    if (error) {
      setError(friendlyAuthError(error));
    } else {
      setSent(true);
      startCooldown();
    }
    setLoading(false);
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError('');
    setLoading(true);

    const redirectUrl = `${window.location.origin}/auth/recovery/callback`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectUrl,
    });

    if (error) {
      setError(friendlyAuthError(error));
    } else {
      startCooldown();
    }
    setLoading(false);
  };

  if (sent) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md rounded-xl bg-background-secondary p-8 text-center">
          <svg
            className="mx-auto mb-4 h-14 w-14 text-primary"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          <h1 className="text-2xl font-bold text-text mb-2">Check Your Email</h1>
          <p className="text-text-secondary mb-1">We sent a password reset link to</p>
          <p className="text-text font-semibold mb-4">{email}</p>
          <p className="text-text-muted text-sm mb-6">
            The link will expire in 1 hour. If you don&apos;t see it, check your spam folder.
          </p>

          {error && (
            <p className="text-danger text-sm mb-4" role="alert">
              {error}
            </p>
          )}

          <button
            onClick={handleResend}
            disabled={loading || cooldown > 0}
            className="text-sm text-primary hover:text-primary-light transition disabled:text-text-muted">
            {resendLabel(loading, cooldown)}
          </button>

          <p className="mt-6 text-text-muted text-sm">
            <Link
              href="/login"
              className="text-primary hover:text-primary-light underline underline-offset-2 transition">
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-xl bg-background-secondary p-8">
        <h1 className="pageheader mb-2">Reset Password</h1>
        <p className="text-text-muted mb-8">
          Enter the email address associated with your account and we&apos;ll send you a link to
          reset your password.
        </p>

        <form onSubmit={handleSend} className="space-y-4">
          <label htmlFor="reset-email" className="sr-only">
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            name="email"
            autoComplete="email"
            autoFocus
            placeholder="Email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError('');
            }}
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />

          {error && (
            <p className="text-danger text-sm" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary p-3 text-white font-semibold hover:bg-primary-dark transition disabled:opacity-50">
            {loading ? 'Sending…' : 'Send Reset Link'}
          </button>
        </form>

        <p className="mt-6 text-center text-text-muted text-sm">
          <Link
            href="/login"
            className="text-primary hover:text-primary-light underline underline-offset-2 transition">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
