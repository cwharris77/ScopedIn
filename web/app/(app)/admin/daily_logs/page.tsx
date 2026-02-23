'use client';

import { ResourceTable } from '@/components/admin/ResourceTable';

export default function DailyLogsPage() {
  return (
    <ResourceTable
      resource="daily_logs"
      title="Daily Logs"
      defaultSort="date"
      columns={[
        {
          key: 'id',
          label: 'ID',
          render: (v) => (
            <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code>
          ),
        },
        {
          key: 'date',
          label: 'Date',
          render: (v) => (v ? new Date(String(v)).toLocaleDateString() : '—'),
        },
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
          key: 'accuracy',
          label: 'Accuracy',
          render: (v) => (v != null ? `${v}%` : '—'),
        },
      ]}
    />
  );
}
