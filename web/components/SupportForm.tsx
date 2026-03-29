'use client';

import { useAuth } from '@/contexts/AuthContext';
import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import { contactSubmissionBodySchema } from '@shared/validation/contactSubmission';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

type SupportFormProps = {
  kind: 'support' | 'feedback';
  title: string;
  description: string;
};

type SupportFormFields = {
  message: string;
  email?: string;
};

function buildSchema(requireEmail: boolean) {
  return contactSubmissionBodySchema.omit({ kind: true }).superRefine((data, ctx) => {
    if (!requireEmail) return;
    const e = data.email;
    if (e === undefined || e === '') {
      ctx.addIssue({ code: 'custom', message: 'Email is required', path: ['email'] });
      return;
    }
    if (!z.string().email().safeParse(e).success) {
      ctx.addIssue({ code: 'custom', message: 'Enter a valid email address', path: ['email'] });
    }
  });
}

export function SupportForm({ kind, title, description }: SupportFormProps) {
  const { session } = useAuth();
  const hasSession = Boolean(session?.user?.id);
  const schema = useMemo(() => buildSchema(!hasSession), [hasSession]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupportFormFields>({
    resolver: zodResolver(schema),
    defaultValues: {
      message: '',
      email: session?.user?.email ?? '',
    },
  });

  const mailtoSubject = kind === 'support' ? 'ScopedIn support' : 'Feedback';

  async function onSubmit(data: SupportFormFields) {
    const res = await fetch('/api/support-submission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,
        message: data.message,
        email: hasSession ? '' : (data.email ?? ''),
      }),
    });

    const resBody = (await res.json().catch(() => ({}))) as { error?: string };

    if (!res.ok) {
      throw new Error(resBody.error ?? 'Something went wrong');
    }

    reset({
      message: '',
      email: session?.user?.email ?? '',
    });
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12">
      <div className="mb-8 text-center">
        <Link
          href="/login"
          className="text-text-muted hover:text-text-secondary mb-6 inline-block text-sm transition">
          ← Back to sign in
        </Link>
        <h1 className="text-2xl font-semibold text-white">{title}</h1>
        <p className="text-text-muted mt-2 text-sm">{description}</p>
      </div>

      <div className="rounded-xl border border-border bg-background-secondary p-6">
        <p className="text-text-muted mb-4 text-xs">
          Prefer email?{' '}
          <a
            href={getSupportMailtoUrl({ subject: mailtoSubject })}
            className="text-primary hover:underline">
            {SUPPORT_EMAIL}
          </a>
        </p>

        <form
          onSubmit={handleSubmit(
            async (data) => {
              setSubmitError(null);
              try {
                await onSubmit(data);
                const msg =
                  kind === 'support'
                    ? 'Thanks — we received your message.'
                    : 'Thanks for the feedback!';
                toast.success(msg);
              } catch (e) {
                const msg = e instanceof Error ? e.message : 'Something went wrong';
                setSubmitError(msg);
              }
            },
            () => setSubmitError(null)
          )}
          className="space-y-4">
          {!hasSession && (
            <div>
              <label htmlFor="support-email" className="text-text-secondary mb-1.5 block text-sm">
                Email
              </label>
              <input
                id="support-email"
                type="email"
                autoComplete="email"
                className="border-border bg-background text-text focus:ring-primary w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2"
                {...register('email')}
              />
              {errors.email && <p className="text-danger mt-1 text-xs">{errors.email.message}</p>}
            </div>
          )}

          <div>
            <label htmlFor="support-message" className="text-text-secondary mb-1.5 block text-sm">
              Message
            </label>
            <textarea
              id="support-message"
              rows={6}
              className="border-border bg-background text-text focus:ring-primary w-full resize-y rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2"
              {...register('message')}
            />
            {errors.message && <p className="text-danger mt-1 text-xs">{errors.message.message}</p>}
          </div>

          {submitError && <p className="text-danger text-sm">{submitError}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-primary hover:bg-primary/90 w-full rounded-lg py-2.5 text-sm font-medium text-white transition disabled:opacity-50">
            {isSubmitting ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
