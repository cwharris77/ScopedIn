'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { ExportTasksPanel } from './ExportTasksPanel';

export function CollapsibleExportPanel() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl bg-background-secondary overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-background-tertiary/50">
        <div>
          <span className="text-sm font-semibold text-white">Export your data</span>
          {!expanded && (
            <span className="ml-2 text-xs text-text-muted">CSV or JSON · pick date range</span>
          )}
        </div>
        {expanded ? (
          <ChevronUp size={18} className="text-text-muted shrink-0" />
        ) : (
          <ChevronDown size={18} className="text-text-muted shrink-0" />
        )}
      </button>
      {/* Lazy mount: ExportTasksPanel state (date range, field groups) resets on collapse — intentional. */}
      {expanded && (
        <div className="border-t border-border">
          <ExportTasksPanel embedded />
        </div>
      )}
    </div>
  );
}
