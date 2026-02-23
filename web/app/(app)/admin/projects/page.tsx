'use client';

import { ResourceTable } from '@/components/admin/ResourceTable';

export default function ProjectsPage() {
  return (
    <ResourceTable
      resource="projects"
      title="Projects"
      columns={[
        {
          key: 'id',
          label: 'ID',
          render: (v) => (
            <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code>
          ),
        },
        { key: 'name', label: 'Name' },
        {
          key: 'user_id',
          label: 'User ID',
          render: (v) => (
            <code className="text-xs text-[--color-text-muted]">
              {String(v ?? '—').slice(0, 8)}…
            </code>
          ),
        },
        {
          key: 'created_at',
          label: 'Created',
          render: (v) => (v ? new Date(String(v)).toLocaleDateString() : '—'),
        },
      ]}
    />
  );
}
