'use client';

import { useSubtasks } from '@shared/hooks/useSubtasks';
import { useMemo, useState } from 'react';

export function SubtaskList({ taskId }: { taskId: string }) {
  const { subtasks, addSubtask, toggleSubtask, deleteSubtask } = useSubtasks(taskId);
  const [newTitle, setNewTitle] = useState('');
  const completedCount = useMemo(() => subtasks.filter((s) => s.completed).length, [subtasks]);

  const handleAdd = async () => {
    const title = newTitle.trim();
    if (!title) return;
    await addSubtask(title);
    setNewTitle('');
  };

  return (
    <div className="space-y-2">
      <h3 className="text-text-muted text-[10px] font-black uppercase tracking-[0.2em]">
        CHECK LIST
      </h3>
      {subtasks.length > 0 && (
        <p className="text-text-muted text-xs">
          {completedCount}/{subtasks.length} completed
        </p>
      )}
      {subtasks.map((s) => (
        <div key={s.id} className="group flex items-center gap-2">
          <input
            type="checkbox"
            checked={s.completed}
            onChange={() => toggleSubtask(s.id, !s.completed)}
            className="accent-primary h-4 w-4 cursor-pointer"
            aria-label={`Mark subtask ${s.title} complete`}
          />
          <span
            className={`flex-1 text-sm ${s.completed ? 'text-text-muted line-through' : 'text-white'}`}>
            {s.title}
          </span>
          <button
            type="button"
            onClick={() => deleteSubtask(s.id)}
            className="text-text-muted hover:text-danger opacity-0 transition-opacity group-hover:opacity-100"
            aria-label={`Delete subtask ${s.title}`}>
            ×
          </button>
        </div>
      ))}
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Add item..."
          className="border-border placeholder-text-muted focus:border-primary flex-1 border-b bg-transparent py-1 text-sm text-white outline-none focus:border-[#087f8c]"
        />
      </div>
    </div>
  );
}
