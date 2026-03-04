'use client';

import dynamic from 'next/dynamic';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

const LoginForm = dynamic(() => import('./login-form'), { ssr: false });

function LoginPageContent() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') ?? undefined;

  return <LoginForm redirectTo={redirect} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<div className="flex min-h-screen items-center justify-center bg-background" />}>
      <LoginPageContent />
    </Suspense>
  );
}
