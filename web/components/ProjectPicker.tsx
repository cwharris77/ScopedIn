'use client';

import { Project } from '@shared/types';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface ProjectPickerProps {
  projects: Project[];
  projectId: string | null;
  onProjectChange: (id: string | null) => void;
}

export function ProjectPicker({ projects, projectId, onProjectChange }: ProjectPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = projectId ? projects.find((p) => p.id === projectId) : null;

  return (
    <div className="relative">
      <label className="text-text-secondary mb-1.5 block text-sm font-medium">Project</label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="border-border placeholder-text-muted flex w-full items-center justify-between rounded-lg border bg-background px-3 py-2 text-left text-sm text-white outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
        {selected ? (
          <span className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: selected.color || '#6b7280' }}
            />
            {selected.name}
          </span>
        ) : (
          <span className="text-text-muted">No project</span>
        )}
        <ChevronDown size={16} className="text-text-muted shrink-0" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="border-border bg-background-secondary absolute top-full left-0 right-0 z-50 mt-1 max-h-48 overflow-auto rounded-lg border py-1 shadow-lg">
            <button
              type="button"
              onClick={() => {
                onProjectChange(null);
                setOpen(false);
              }}
              className={`hover:bg-background-tertiary w-full px-3 py-2 text-left text-sm ${
                !projectId ? 'bg-background-tertiary text-primary' : 'text-white'
              }`}>
              No project
            </button>
            {projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  onProjectChange(project.id);
                  setOpen(false);
                }}
                className={`hover:bg-background-tertiary flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${
                  projectId === project.id ? 'bg-background-tertiary text-primary' : 'text-white'
                }`}>
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: project.color || '#6b7280' }}
                />
                {project.name}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
