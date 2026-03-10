'use client';

import dynamic from 'next/dynamic';
import { AuthFormSkeleton } from '@/components/AuthFormSkeleton';

const SignupForm = dynamic(() => import('@/app/signup/signup-form').then((mod) => mod.default), {
  ssr: false,
  loading: () => <AuthFormSkeleton />,
});

export function SignupPageClient() {
  return <SignupForm />;
}
