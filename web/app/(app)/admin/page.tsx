'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useIsAdmin } from '@/hooks/useIsAdmin';

const ProjectsSection = dynamic(
  () => import('@/app/(app)/manage/projects-section').then((m) => ({ default: m.ProjectsSection })),
  { ssr: false }
);
const TagsSection = dynamic(
  () => import('@/app/(app)/manage/tags-section').then((m) => ({ default: m.TagsSection })),
  { ssr: false }
);
const AccountSection = dynamic(
  () => import('@/components/admin/AccountSection').then((m) => ({ default: m.AccountSection })),
  { ssr: false }
);
const GoalsSection = dynamic(
  () => import('@/components/admin/GoalsSection').then((m) => ({ default: m.GoalsSection })),
  { ssr: false }
);
const LegalSection = dynamic(
  () => import('@/components/admin/LegalSection').then((m) => ({ default: m.LegalSection })),
  { ssr: false }
);
const DangerZoneSection = dynamic(
  () =>
    import('@/components/admin/DangerZoneSection').then((m) => ({
      default: m.DangerZoneSection,
    })),
  { ssr: false }
);
const SystemSection = dynamic(
  () => import('@/components/admin/SystemSection').then((m) => ({ default: m.SystemSection })),
  { ssr: false }
);

type AdminSegment = 'account' | 'projects' | 'tags' | 'goals' | 'legal' | 'danger' | 'system';

const BASE_SEGMENTS: { key: AdminSegment; label: string }[] = [
  { key: 'account', label: 'Account' },
  { key: 'projects', label: 'Projects' },
  { key: 'tags', label: 'Tags' },
  { key: 'goals', label: 'Goals' },
  { key: 'legal', label: 'Legal' },
  { key: 'danger', label: 'Danger Zone' },
];

export default function AdminPage() {
  const searchParams = useSearchParams();
  const { isAdmin } = useIsAdmin();
  const segments = [
    ...BASE_SEGMENTS,
    ...(isAdmin ? [{ key: 'system' as const, label: 'System' }] : []),
  ];
  const segment = (searchParams.get('segment') as AdminSegment) || 'account';

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="pageheader mb-6">Admin</h1>
      <div className="bg-background-secondary mb-8 flex flex-wrap gap-1 rounded-xl p-1">
        {segments.map((s) => (
          <Link
            key={s.key}
            href={`/admin?segment=${s.key}`}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              segment === s.key ? 'bg-primary text-white' : 'text-text-muted hover:text-white'
            }`}>
            {s.label}
          </Link>
        ))}
      </div>
      {segment === 'account' && <AccountSection />}
      {segment === 'projects' && <ProjectsSection />}
      {segment === 'tags' && <TagsSection />}
      {segment === 'goals' && <GoalsSection />}
      {segment === 'legal' && <LegalSection />}
      {segment === 'danger' && <DangerZoneSection />}
      {segment === 'system' && isAdmin && <SystemSection />}
    </div>
  );
}
