'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SiGithub, SiGoogle } from 'react-icons/si';

const loginFormSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(1, 'Please enter your password'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

type LoginFormProps = {
  redirectTo?: string;
  initialError?: string;
};

function getErrorMessage(errorCode?: string): string {
  if (errorCode === 'auth_callback_failed') {
    return 'The reset link may have expired or was opened in a different browser. Please request a new password reset from the same browser.';
  }
  if (errorCode === 'otp_expired') {
    return 'The reset link has expired. Please request a new password reset.';
  }
  return '';
}

function sanitizeRedirect(redirectTo?: string): string {
  if (!redirectTo) return '/';
  if (redirectTo.startsWith('/') && !redirectTo.startsWith('//')) return redirectTo;
  return '/';
}

export default function LoginForm({ redirectTo, initialError }: LoginFormProps) {
  const [serverError, setServerError] = useState(getErrorMessage(initialError) || '');
  const supabase = createClient();
  const router = useRouter();
  const destination = sanitizeRedirect(redirectTo);

  const { register, handleSubmit, formState } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = handleSubmit(async (data) => {
    setServerError('');
    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (error) {
      setServerError(friendlyAuthError(error));
      posthog.capture(POSTHOG_EVENTS.LOGIN_ERROR, {
        method: 'email',
        error_message: error.message,
      });
    } else {
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, {
        method: 'email',
        user_id: authData.user?.id,
      });
      router.push(destination);
      router.refresh();
    }
  });

  const handleOAuth = async (provider: 'google' | 'github') => {
    posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: provider });
    const callbackUrl = new URL('/auth/callback', window.location.origin);
    const safeRedirect = sanitizeRedirect(redirectTo);
    if (safeRedirect !== '/') callbackUrl.searchParams.set('redirect', safeRedirect);
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: callbackUrl.toString() },
    });
  };

  const [anonLoading, setAnonLoading] = useState(false);

  const handleTryAnonymously = async () => {
    setAnonLoading(true);
    const { error } = await supabase.auth.signInAnonymously();
    setAnonLoading(false);
    if (error) {
      setServerError('Something went wrong. Please try again.');
      return;
    }
    posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, { method: 'anonymous' });
    router.push('/');
    router.refresh();
  };

  const loading = formState.isSubmitting;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-xl bg-background-secondary p-8">
        <h1 className="pageheader mb-2">ScopedIn</h1>
        <p className="text-text-muted mb-8">Master your estimation</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="login-email" className="sr-only">
            Email
          </label>
          <input
            {...register('email')}
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="Email"
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {formState.errors.email && (
            <p className="text-danger text-sm">{formState.errors.email.message}</p>
          )}
          <label htmlFor="login-password" className="sr-only">
            Password
          </label>
          <input
            {...register('password')}
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Password"
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {formState.errors.password && (
            <p className="text-danger text-sm">{formState.errors.password.message}</p>
          )}
          {serverError && (
            <p className="text-danger text-sm">
              {serverError}
              {(initialError === 'auth_callback_failed' || initialError === 'otp_expired') && (
                <>
                  {' '}
                  <Link href="/forgot-password" className="underline hover:text-primary">
                    Request new reset
                  </Link>
                </>
              )}
            </p>
          )}
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm text-text-muted hover:text-primary transition">
              Forgot password?
            </Link>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-primary p-3 text-white font-semibold hover:bg-primary-dark transition disabled:opacity-50">
            {loading ? 'Signing in…' : 'Sign in'}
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
          Don&apos;t have an account?{' '}
          <Link
            href="/signup"
            className="text-primary hover:text-primary-light underline underline-offset-2 transition">
            Sign Up
          </Link>
        </p>

        <div className="mt-6 flex items-center gap-4">
          <div className="flex-1 border-t border-border" />
          <span className="text-text-muted text-xs">or</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <button
          type="button"
          onClick={handleTryAnonymously}
          disabled={anonLoading}
          className="mt-4 w-full text-center text-text-muted text-sm underline underline-offset-2 hover:text-white transition disabled:opacity-50">
          {anonLoading ? 'Setting up demo…' : 'Try without signing in'}
        </button>
      </div>
    </div>
  );
}
