'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import {
  formatTasksAsCsv,
  formatTasksAsJson,
  EXPORT_FIELD_GROUPS,
  EXPORT_FIELD_GROUP_ORDER,
  DEFAULT_FIELD_GROUPS,
  getFieldsFromGroups,
  type ExportFieldGroupKey,
} from '@shared/utils/exportTasks';
import type { EnrichedTask } from '@shared/utils/fetchTasksForExport';
import { useState } from 'react';
import Link from 'next/link';

function toDateInputValue(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function ExportTasksPanel({ showHeader = true }: { showHeader?: boolean }) {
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
  const [selectedGroups, setSelectedGroups] = useState<Set<ExportFieldGroupKey>>(
    new Set(DEFAULT_FIELD_GROUPS)
  );
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleGroup(key: ExportFieldGroupKey) {
    setSelectedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  async function handleExport() {
    if (!userId || selectedGroups.size === 0) return;
    setError(null);
    setLoading(true);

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
      const activeFields = getFieldsFromGroups(Array.from(selectedGroups));
      const content =
        format === 'csv'
          ? formatTasksAsCsv(tasks, activeFields)
          : formatTasksAsJson(tasks, activeFields);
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
      setLoading(false);
    }
  }

  const groupCount = selectedGroups.size;
  const canExport = groupCount > 0;

  return (
    <div className={showHeader ? 'rounded-xl bg-background-secondary p-6' : 'p-6'}>
      {showHeader && (
        <>
          <h2 className="text-lg font-semibold text-white mb-1">Export Your Data</h2>
          <p className="text-sm text-text-muted mb-5">
            Download your tasks as a file you can open in Excel, import into other apps, or keep as
            a backup.
          </p>
        </>
      )}

      {isLimited && (
        <p className="text-xs text-text-muted mb-5 bg-background rounded-lg px-3 py-2.5 border border-border">
          Free plan: limited to the last 30 days.{' '}
          <Link href="/upgrade?feature=export" className="text-primary hover:underline">
            Upgrade for full history →
          </Link>
        </p>
      )}

      {/* Date range */}
      <div className="mb-6">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">
          Date Range
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex flex-col gap-1 flex-1">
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
          <div className="flex flex-col gap-1 flex-1">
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
      </div>

      {/* Field groups */}
      <div className="mb-6">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">
          What to Include
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {EXPORT_FIELD_GROUP_ORDER.map((key, index) => {
            const group = EXPORT_FIELD_GROUPS[key];
            const isSelected = selectedGroups.has(key);
            const isLastOdd =
              index === EXPORT_FIELD_GROUP_ORDER.length - 1 &&
              EXPORT_FIELD_GROUP_ORDER.length % 2 === 1;
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleGroup(key)}
                aria-pressed={isSelected}
                className={`flex items-start gap-3 rounded-lg border px-3 py-3 text-left transition cursor-pointer ${isLastOdd ? 'sm:col-span-2' : ''} ${
                  isSelected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-background hover:border-primary/40'
                }`}>
                <div
                  className={`mt-0.5 h-4 w-4 shrink-0 rounded border-2 flex items-center justify-center transition ${
                    isSelected ? 'border-primary bg-primary' : 'border-border'
                  }`}>
                  {isSelected && (
                    <svg
                      className="h-2.5 w-2.5 text-white"
                      fill="none"
                      viewBox="0 0 10 10"
                      stroke="currentColor"
                      strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M1.5 5.5L4 8l4.5-5" />
                    </svg>
                  )}
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold leading-tight ${isSelected ? 'text-white' : 'text-text-secondary'}`}>
                    {group.label}
                  </p>
                  <p className="text-xs text-text-muted mt-0.5">{group.description}</p>
                </div>
              </button>
            );
          })}
        </div>
        {!canExport && (
          <p role="alert" className="text-xs text-danger mt-2">
            Select at least one group to export.
          </p>
        )}
      </div>

      {/* Format */}
      <div className="mb-6">
        <p className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-2">Format</p>
        <div className="flex flex-col sm:flex-row gap-2">
          {(
            [
              { fmt: 'csv', label: 'CSV', desc: 'Open in Excel or Google Sheets' },
              { fmt: 'json', label: 'JSON', desc: 'For developers and integrations' },
            ] as const
          ).map(({ fmt, label, desc }) => {
            const isSelected = format === fmt;
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                aria-pressed={isSelected}
                className={[
                  'flex items-center gap-3 rounded-lg border px-3 py-3 text-left flex-1',
                  'transition cursor-pointer',
                  isSelected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-background hover:border-primary/40',
                ].join(' ')}>
                <div
                  className={`h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center transition ${
                    isSelected ? 'border-primary' : 'border-border'
                  }`}>
                  {isSelected && <div className="h-2 w-2 rounded-full bg-primary" />}
                </div>
                <div>
                  <p
                    className={`text-sm font-semibold leading-tight ${isSelected ? 'text-white' : 'text-text-secondary'}`}>
                    {label}
                  </p>
                  <p className="text-xs text-text-muted">{desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger mb-3">
          {error}
        </p>
      )}

      <button
        onClick={handleExport}
        disabled={loading || !canExport}
        className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed">
        {loading
          ? 'Exporting…'
          : `Export ${groupCount} group${groupCount !== 1 ? 's' : ''} as ${format.toUpperCase()}`}
      </button>
    </div>
  );
}
