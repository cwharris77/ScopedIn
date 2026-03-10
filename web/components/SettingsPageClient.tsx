'use client';

import dynamic from 'next/dynamic';
import { SettingsSkeleton } from '@/components/SettingsSkeleton';

const SettingsContent = dynamic(
  () => import('@/components/SettingsContent').then((mod) => mod.default),
  { ssr: false, loading: () => <SettingsSkeleton /> }
);

export function SettingsPageClient() {
  return <SettingsContent />;
}
