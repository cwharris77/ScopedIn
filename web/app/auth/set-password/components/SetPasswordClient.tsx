'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import Link from 'next/link';
import { useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const MIN_PASSWORD_LENGTH = 6;

const setPasswordSchema = z
  .object({
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type SetPasswordValues = z.infer<typeof setPasswordSchema>;

export function SetPasswordClient() {
  const [showPassword, setShowPassword] = useState(false);
  const [noSession, setNoSession] = useState(false);
  const [success, setSuccess] = useState(false);
  const [serverError, setServerError] = useState('');
  const supabase = createClient();

  const { register, handleSubmit, formState, control } = useForm<SetPasswordValues>({
    resolver: zodResolver(setPasswordSchema),
  });

  const [passwordValue, confirmValue] = useWatch({
    control,
    name: ['password', 'confirmPassword'],
  });

  useMountEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) setNoSession(true);
    });
  });

  const onSubmit = handleSubmit(async (data) => {
    setServerError('');
    try {
      const { error } = await supabase.auth.updateUser({ password: data.password });
      if (error) {
        setServerError(friendlyAuthError(error));
        return;
      }
      try {
        await supabase.auth.signOut();
      } catch {
        // Password was updated; signOut failure is non-critical
      }
      setSuccess(true);
    } catch {
      // errors handled above
    }
  });

  const hasMinLength = (passwordValue ?? '').length >= MIN_PASSWORD_LENGTH;
  const passwordsMatch = (passwordValue ?? '').length > 0 && passwordValue === confirmValue;
  const canSubmit = hasMinLength && passwordsMatch && !formState.isSubmitting;

  if (noSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md rounded-xl bg-background-secondary p-8 text-center">
          <p className="text-text-muted mb-4">
            This link has expired or has already been used. Request a new password reset.
          </p>
          <Link
            href="/login"
            className="text-primary hover:text-primary-light underline underline-offset-2 transition">
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md rounded-xl bg-background-secondary p-8 text-center">
          <svg
            className="mx-auto mb-4 h-16 w-16 text-success"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h1 className="text-2xl font-bold text-success mb-2">Password Successfully Reset</h1>
          <p className="text-text-muted mb-6">
            You can close this page now. Sign in with your new password on the login page.
          </p>
          <Link
            href="/login"
            className="text-primary hover:text-primary-light font-medium underline underline-offset-2 transition">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-xl bg-background-secondary p-8">
        <h1 className="pageheader mb-2">Set New Password</h1>
        <p className="text-text-muted mb-8">Choose a strong password to secure your account.</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="new-password" className="sr-only">
            New password
          </label>
          <div className="relative">
            <input
              {...register('password')}
              id="new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="New password"
              className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text transition"
              aria-label={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                  />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              )}
            </button>
          </div>

          <label htmlFor="confirm-password" className="sr-only">
            Confirm password
          </label>
          <input
            {...register('confirmPassword')}
            id="confirm-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Confirm password"
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />

          <div className="flex gap-4 text-sm text-text-secondary justify-center">
            <span className={hasMinLength ? 'text-success' : ''}>
              {hasMinLength ? '✓' : '○'} At least {MIN_PASSWORD_LENGTH} characters
            </span>
            <span className={passwordsMatch ? 'text-success' : ''}>
              {passwordsMatch ? '✓' : '○'} Passwords match
            </span>
          </div>

          {serverError && (
            <p className="text-danger text-sm" role="alert">
              {serverError}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="w-full rounded-lg bg-primary p-3 text-white font-semibold hover:bg-primary-dark transition disabled:opacity-50">
            {formState.isSubmitting ? 'Updating…' : 'Update Password'}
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
