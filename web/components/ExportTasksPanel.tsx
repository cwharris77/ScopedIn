'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { fetchTasksForExport } from '@shared/utils/fetchTasksForExport';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import { useState } from 'react';
import Link from 'next/link';

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function ExportTasksPanel() {
  const supabase = createClient();
  const { session } = useAuth();
  const { tier } = useProfile();
  const canExport = getTierLimits(tier).canExport;
  const userId = session?.user?.id;

  const [startDate, setStartDate] = useState(() =>
    toDateInputValue(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000))
  );
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [loadingFormat, setLoadingFormat] = useState<'csv' | 'json' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canExport) {
    return (
      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-2">Export Your Data</h2>
        <p className="text-sm text-text-secondary mb-4">Export is a Pro feature.</p>
        <Link href="/upgrade?feature=export" className="text-sm text-primary hover:underline">
          Upgrade to Pro →
        </Link>
      </div>
    );
  }

  async function handleExport(format: 'csv' | 'json') {
    if (!userId) return;
    setError(null);
    setLoadingFormat(format);

    const start = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;

    try {
      const tasks = await fetchTasksForExport(supabase, { userId, startDate: start, endDate: end });
      const content = format === 'csv' ? formatTasksAsCsv(tasks) : formatTasksAsJson(tasks);
      const mimeType = format === 'csv' ? 'text/csv' : 'application/json';
      const filename = `scopedin-export-${toDateInputValue(new Date())}.${format}`;

      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError('Export failed. Please try again.');
    } finally {
      setLoadingFormat(null);
    }
  }

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Export Your Data</h2>
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="export-start-date" className="text-xs text-text-muted">
            From
          </label>
          <input
            id="export-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="date-input-on-dark rounded-lg bg-background border border-border px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="export-end-date" className="text-xs text-text-muted">
            To
          </label>
          <input
            id="export-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="date-input-on-dark rounded-lg bg-background border border-border px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>
      {error && <p className="text-sm text-danger mb-3">{error}</p>}
      <div className="flex gap-3">
        <button
          onClick={() => handleExport('csv')}
          disabled={loadingFormat !== null}
          className="flex-1 rounded-xl bg-background border border-border px-4 py-2.5 text-sm font-semibold text-white hover:border-primary transition disabled:opacity-50 disabled:cursor-not-allowed">
          {loadingFormat === 'csv' ? 'Exporting…' : 'Export CSV'}
        </button>
        <button
          onClick={() => handleExport('json')}
          disabled={loadingFormat !== null}
          className="flex-1 rounded-xl bg-background border border-border px-4 py-2.5 text-sm font-semibold text-white hover:border-primary transition disabled:opacity-50 disabled:cursor-not-allowed">
          {loadingFormat === 'json' ? 'Exporting…' : 'Export JSON'}
        </button>
      </div>
    </div>
  );
}
