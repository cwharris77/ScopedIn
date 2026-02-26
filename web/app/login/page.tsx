'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';

const LoginForm = dynamic(() => import('./login-form'), { ssr: false });

export default function LoginPage() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') ?? undefined;

  return <LoginForm redirectTo={redirect} />;
}
