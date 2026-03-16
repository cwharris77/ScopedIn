'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AuthFormSkeleton } from '@/components/AuthFormSkeleton';

const LoginForm = dynamic(() => import('@/app/login/login-form').then((mod) => mod.default), {
  ssr: false,
  loading: () => <AuthFormSkeleton />,
});

function LoginPageContent() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') ?? undefined;
  const error = searchParams.get('error') ?? undefined;

  return <LoginForm redirectTo={redirect} initialError={error} />;
}

export function LoginPageClient() {
  return (
    <Suspense fallback={<AuthFormSkeleton />}>
      <LoginPageContent />
    </Suspense>
  );
}
