'use client';

import { COMPLETION_REASONS } from '@shared/constants/completionReasons';
import type { Task } from '@shared/types';
import { X } from 'lucide-react';
import { useState } from 'react';

interface CompletionNotesModalProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
  /** Sync or async. If async returns false, modal stays open. */
  onSubmit: (notes: string | null) => void | Promise<boolean | void>;
}

export function CompletionNotesModal({
  task,
  isOpen,
  onClose,
  onSubmit,
}: CompletionNotesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [details, setDetails] = useState('');

  const handleToggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDone = async () => {
    const parts: string[] = [];
    if (selected.size > 0) {
      parts.push(Array.from(selected).join(', '));
    }
    if (details.trim()) parts.push(details.trim());
    const notes = parts.length > 0 ? parts.join('. ') : null;
    const result = await Promise.resolve(onSubmit(notes));
    if (result === false) return;
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  const handleSkip = async () => {
    const result = await Promise.resolve(onSubmit(null));
    if (result === false) return;
    setSelected(new Set());
    setDetails('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-background-secondary p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">How did it go?</h3>
          <button
            onClick={handleSkip}
            className="text-text-muted hover:text-white"
            aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <p className="text-text-muted mb-4 text-sm">{`"${task.name}"`}</p>
        <div className="mb-4 flex flex-wrap gap-2">
          {COMPLETION_REASONS.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => handleToggle(r.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                selected.has(r.id)
                  ? 'bg-primary text-white'
                  : 'border border-border bg-background text-text-secondary hover:bg-background-tertiary'
              }`}>
              {r.label}
            </button>
          ))}
        </div>
        <textarea
          placeholder="Add details (optional)"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="border-border bg-background mb-4 w-full rounded-lg border px-3 py-2 text-sm text-white placeholder:text-text-muted"
          rows={2}
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSkip}
            className="flex-1 rounded-lg border border-border px-4 py-2 text-sm text-text-secondary hover:bg-background-tertiary">
            Skip
          </button>
          <button
            type="button"
            onClick={handleDone}
            className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
