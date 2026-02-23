'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ProjectsSection } from './projects-section';
import { TagsSection } from './tags-section';

type Segment = 'projects' | 'tags';

function ManagePage() {
  const searchParams = useSearchParams();
  const segmentParam = searchParams.get('segment');
  const segment: Segment = segmentParam === 'tags' ? 'tags' : 'projects';

  return (
    <div className="mx-auto max-w-4xl">
      {/* Header */}
      <h1 className="pageheader mb-6">Manage</h1>

      {/* Segmented Control - styled like mobile Manage */}
      <div className="bg-background-secondary mb-8 flex rounded-xl p-1">
        <Link
          href="/manage?segment=projects"
          className={`flex flex-1 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold transition ${
            segment === 'projects' ? 'bg-primary text-white' : 'text-text-muted hover:text-white'
          }`}>
          Projects
        </Link>
        <Link
          href="/manage?segment=tags"
          className={`flex flex-1 items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold transition ${
            segment === 'tags' ? 'bg-primary text-white' : 'text-text-muted hover:text-white'
          }`}>
          Tags
        </Link>
      </div>

      {segment === 'projects' ? <ProjectsSection /> : <TagsSection />}
    </div>
  );
}

export default function ManagePageWrapper() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ManagePage />
    </Suspense>
  );
}
