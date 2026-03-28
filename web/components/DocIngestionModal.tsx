'use client';

import type { ExtractedTask } from '@shared/services/llm/service';
import { extractTasks } from '@shared/services/llm/service';
import type { MinimalSupabaseClient } from '@shared/services/llm/service';
import { TaskPriority, type TaskPriorityName } from '@shared/constants';
import type { TaskInsert } from '@shared/types';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

interface DocIngestionModalProps {
  supabase: MinimalSupabaseClient;
  isOpen: boolean;
  onClose: () => void;
  onAdd: (task: Omit<TaskInsert, 'user_id'>, tagIds?: string[]) => Promise<void>;
}

interface DraftTask extends ExtractedTask {
  selected: boolean;
}

type Phase = 'input' | 'review';

const PRIORITY_LABELS: Record<ExtractedTask['priority'], string> = {
  low: 'Low',
  medium: 'Med',
  high: 'High',
};

const PRIORITY_COLORS: Record<ExtractedTask['priority'], string> = {
  low: 'text-low-priority',
  medium: 'text-medium-priority',
  high: 'text-high-priority',
};

export function DocIngestionModal({ supabase, isOpen, onClose, onAdd }: DocIngestionModalProps) {
  const [phase, setPhase] = useState<Phase>('input');
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<DraftTask[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    setPhase('input');
    setText('');
    setDrafts([]);
    setFileName(null);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsLoadingFile(true);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setText((ev.target?.result as string) ?? '');
      setIsLoadingFile(false);
    };
    reader.onerror = () => {
      toast.error('Failed to read file.');
      setIsLoadingFile(false);
      setFileName(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExtract = async () => {
    if (text.trim().length < 10) return;
    setIsExtracting(true);
    try {
      const result = await extractTasks(supabase, text.trim());
      if (result.isUpgradeRequired) {
        toast.error('Document ingestion is a Pro feature. Upgrade to use it.');
        return;
      }
      if (!result.tasks) {
        toast.error(result.errorDetail || 'Extraction failed. Please try again.');
        return;
      }
      if (result.tasks.length === 0) {
        toast.error('No actionable tasks found. Try adding more detail to your text.');
        return;
      }
      setDrafts(result.tasks.map((t) => ({ ...t, selected: true })));
      setPhase('review');
    } catch {
      toast.error('Extraction failed. Please try again.');
    } finally {
      setIsExtracting(false);
    }
  };

  const toggleDraft = (idx: number) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, selected: !d.selected } : d)));
  };

  const updateDraftName = (idx: number, name: string) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, name } : d)));
  };

  const handleCreate = async () => {
    const selected = drafts.filter((d) => d.selected && d.name.trim());
    if (selected.length === 0) return;

    setIsCreating(true);
    const results = await Promise.allSettled(
      selected.map((draft) =>
        onAdd({
          name: draft.name.trim(),
          description: draft.description || null,
          priority: TaskPriority[draft.priority as TaskPriorityName],
          estimated_minutes: draft.estimated_minutes,
          status: 'pending',
          project_id: null,
          due_date: draft.due_date || null,
          recurrence_interval: null,
          recurrence_pattern: null,
        })
      )
    );
    setIsCreating(false);

    const created = results.filter((r) => r.status === 'fulfilled').length;
    if (created > 0) {
      toast.success(`Created ${created} task${created === 1 ? '' : 's'}`);
      handleClose();
    } else {
      toast.error('Failed to create tasks. Please try again.');
    }
  };

  const selectedCount = drafts.filter((d) => d.selected).length;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) handleClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={handleBackdropClick}>
      <div className="bg-background-secondary scrollbar-hide w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-2xl p-5 shadow-xl sm:p-8">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={18} className="text-text-secondary" />
            <h2 className="text-lg font-bold text-text">
              {phase === 'input' ? 'Import from Text' : 'Review Extracted Tasks'}
            </h2>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="text-text-muted hover:text-text rounded-md p-1 transition">
            <X size={20} />
          </button>
        </div>

        {phase === 'input' && (
          <>
            <p className="text-text-muted mb-4 text-sm">
              Upload a file or paste text. AI will extract actionable tasks.
            </p>
            <div className="mb-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoadingFile}
                className="border-border text-text-muted hover:border-primary/60 hover:text-text flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm transition disabled:opacity-50">
                <Upload size={15} />
                {isLoadingFile ? 'Loading…' : fileName ? fileName : 'Upload file (.txt, .md, .csv)'}
              </button>
            </div>
            {!fileName && (
              <p className="text-text-muted mb-2 text-center text-xs">or paste below</p>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your notes, document, or any text here…"
              rows={10}
              className="border-border bg-background text-text placeholder-text-muted w-full resize-none rounded-lg border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <p
              className={`mt-1 text-right text-xs ${text.length > 10000 ? 'text-danger' : 'text-text-muted'}`}>
              {text.length}/10,000
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={handleClose}
                className="border-border text-text-muted hover:text-text rounded-lg border px-4 py-2 text-sm transition">
                Cancel
              </button>
              <button
                onClick={handleExtract}
                disabled={isExtracting || text.trim().length < 10 || text.length > 10000}
                className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                {isExtracting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Extracting…
                  </>
                ) : (
                  'Extract Tasks'
                )}
              </button>
            </div>
          </>
        )}

        {phase === 'review' && (
          <>
            <p className="text-text-muted mb-4 text-sm">
              {drafts.length} task{drafts.length === 1 ? '' : 's'} found. Edit names, deselect any
              you don't want, then create.
            </p>
            <div className="space-y-2">
              {drafts.map((draft, idx) => (
                <div
                  key={idx}
                  className={`border rounded-lg p-3 transition ${
                    draft.selected
                      ? 'border-border bg-background'
                      : 'border-border/40 bg-background opacity-50'
                  }`}>
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={() => toggleDraft(idx)}
                      className="mt-1 h-4 w-4 flex-shrink-0 accent-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => updateDraftName(idx, e.target.value)}
                        disabled={!draft.selected}
                        className="text-text w-full bg-transparent text-sm font-medium focus:outline-none disabled:cursor-default"
                      />
                      {draft.description && (
                        <p className="text-text-muted mt-0.5 text-xs">{draft.description}</p>
                      )}
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2">
                      {draft.due_date && (
                        <span className="text-text-muted text-xs">
                          {new Date(draft.due_date + 'T00:00:00').toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      )}
                      <span className={`text-xs font-medium ${PRIORITY_COLORS[draft.priority]}`}>
                        {PRIORITY_LABELS[draft.priority]}
                      </span>
                      <span className="text-text-muted text-xs">
                        {draft.estimated_minutes < 60
                          ? `${draft.estimated_minutes}m`
                          : `${Math.floor(draft.estimated_minutes / 60)}h${draft.estimated_minutes % 60 ? ` ${draft.estimated_minutes % 60}m` : ''}`}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between gap-2">
              <button
                onClick={() => setPhase('input')}
                className="border-border text-text-muted hover:text-text rounded-lg border px-4 py-2 text-sm transition">
                Back
              </button>
              <div className="flex gap-2">
                <button
                  onClick={handleClose}
                  className="border-border text-text-muted hover:text-text rounded-lg border px-4 py-2 text-sm transition">
                  Cancel
                </button>
                <button
                  onClick={handleCreate}
                  disabled={isCreating || selectedCount === 0}
                  className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                  {isCreating ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Creating…
                    </>
                  ) : (
                    `Create ${selectedCount} Task${selectedCount === 1 ? '' : 's'}`
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
