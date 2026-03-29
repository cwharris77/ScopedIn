'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import type { EnrichedTask } from '@shared/utils/fetchTasksForExport';
import { useState } from 'react';
import Link from 'next/link';

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function ExportTasksPanel() {
  const supabase = createClient();
  const { session } = useAuth();
  const { tier } = useProfile();
  const { maxExportDays } = getTierLimits(tier);
  const userId = session?.user?.id;

  const isLimited = maxExportDays !== Infinity;
  const freeMinStart = toDateInputValue(
    new Date(Date.now() - (isLimited ? maxExportDays : 30) * 24 * 60 * 60 * 1000)
  );

  const [startDate, setStartDate] = useState(() => freeMinStart);
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [loadingFormat, setLoadingFormat] = useState<'csv' | 'json' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport(format: 'csv' | 'json') {
    if (!userId) return;
    setError(null);
    setLoadingFormat(format);

    const rawStart = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;
    // Client-side clamp — server enforces independently.
    const start = isLimited && rawStart < freeMinStart ? freeMinStart : rawStart;

    try {
      const { data, error: fnError } = await supabase.functions.invoke('export-tasks', {
        body: { startDate: start, endDate: end },
      });
      if (fnError) throw fnError;
      const tasks = (data as { tasks: EnrichedTask[] }).tasks;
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
      <h2 className="text-lg font-semibold text-white mb-2">Export Your Data</h2>
      {isLimited && (
        <p className="text-xs text-text-muted mb-4">
          Free plan: last 30 days only.{' '}
          <Link href="/upgrade?feature=export" className="text-primary hover:underline">
            Upgrade for full history →
          </Link>
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="export-start-date" className="text-xs text-text-muted">
            From
          </label>
          <input
            id="export-start-date"
            type="date"
            value={startDate}
            min={isLimited ? freeMinStart : undefined}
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
