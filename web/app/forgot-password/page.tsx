'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import { useCountdown } from '@shared/hooks/useCountdown';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const RESEND_COOLDOWN_SEC = 60;

const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address.'),
});

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

function resendLabel(loading: boolean, cooldown: number): string {
  if (loading) return 'Sending…';
  if (cooldown > 0) return `Resend in ${cooldown}s`;
  return "Didn't get it? Resend";
}

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState('');
  const [sent, setSent] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [cooldown, startCooldown] = useCountdown(RESEND_COOLDOWN_SEC);
  const supabase = createClient();

  const { register, handleSubmit, formState, getValues } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = handleSubmit(async (data) => {
    setServerError('');
    const redirectUrl = `${window.location.origin}/auth/recovery/callback`;
    const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
      redirectTo: redirectUrl,
    });
    if (error) {
      setServerError(friendlyAuthError(error));
    } else {
      setSent(true);
      startCooldown();
    }
  });

  const handleResend = async () => {
    if (cooldown > 0) return;
    setServerError('');
    setResendLoading(true);
    const redirectUrl = `${window.location.origin}/auth/recovery/callback`;
    const { error } = await supabase.auth.resetPasswordForEmail(getValues('email'), {
      redirectTo: redirectUrl,
    });
    if (error) {
      setServerError(friendlyAuthError(error));
    } else {
      startCooldown();
    }
    setResendLoading(false);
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
          <p className="text-text font-semibold mb-4">{getValues('email')}</p>
          <p className="text-text-muted text-sm mb-6">
            The link will expire in 1 hour. If you don&apos;t see it, check your spam folder.
          </p>

          {serverError && (
            <p className="text-danger text-sm mb-4" role="alert">
              {serverError}
            </p>
          )}

          <button
            onClick={handleResend}
            disabled={resendLoading || cooldown > 0}
            className="text-sm text-primary hover:text-primary-light transition disabled:text-text-muted">
            {resendLabel(resendLoading, cooldown)}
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

        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="reset-email" className="sr-only">
            Email
          </label>
          <input
            {...register('email')}
            id="reset-email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="Email"
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {formState.errors.email && (
            <p className="text-danger text-sm" role="alert">
              {formState.errors.email.message}
            </p>
          )}
          {serverError && (
            <p className="text-danger text-sm" role="alert">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={formState.isSubmitting}
            className="w-full rounded-lg bg-primary p-3 text-white font-semibold hover:bg-primary-dark transition disabled:opacity-50">
            {formState.isSubmitting ? 'Sending…' : 'Send Reset Link'}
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
