'use client';

import { createClient } from '@/lib/supabase/client';
import { friendlyAuthError } from '@shared/utils/authErrors';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useState } from 'react';
import { SiGithub, SiGoogle } from 'react-icons/si';

type LoginFormProps = {
  redirectTo?: string;
};

function sanitizeRedirect(redirectTo?: string): string {
  if (!redirectTo) return '/';
  if (redirectTo.startsWith('/') && !redirectTo.startsWith('//')) return redirectTo;
  return '/';
}

export default function LoginForm({ redirectTo }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();
  const destination = sanitizeRedirect(redirectTo);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(friendlyAuthError(error));
      setLoading(false);
      posthog.capture(POSTHOG_EVENTS.LOGIN_ERROR, {
        method: 'email',
        error_message: error.message,
      });
    } else {
      posthog.capture(POSTHOG_EVENTS.USER_SIGNED_IN, {
        method: 'email',
        user_id: data.user?.id,
      });
      router.push(destination);
      router.refresh();
    }
  };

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

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="w-full max-w-md rounded-xl bg-background-secondary p-8">
        <h1 className="pageheader mb-2">ScopedIn</h1>
        <p className="text-text-muted mb-8">Master your estimation</p>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <label htmlFor="login-email" className="sr-only">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          <label htmlFor="login-password" className="sr-only">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg bg-background p-3 text-white border border-border outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
          {error && <p className="text-danger text-sm">{error}</p>}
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
      </div>
    </div>
  );
}
