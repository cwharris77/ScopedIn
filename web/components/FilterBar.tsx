'use client';

import { Project, Tag } from '@shared/types';
import { SORT_OPTIONS, type SortOption } from '@shared/constants';
import { Filter, FolderOpen, Tag as TagIconLucide, X } from 'lucide-react';
import { useRef, useState } from 'react';

interface FilterBarProps {
  tags: Tag[];
  projects: Project[];
  selectedTagIds: Set<string>;
  selectedProjectId: string | null;
  onTagToggle: (tagId: string) => void;
  onProjectChange: (projectId: string | null) => void;
  onClearFilters: () => void;
  sortOption: SortOption;
  onSortChange: (sort: SortOption) => void;
}

export function FilterBar({
  tags,
  projects,
  selectedTagIds,
  selectedProjectId,
  onTagToggle,
  onProjectChange,
  onClearFilters,
  sortOption,
  onSortChange,
}: FilterBarProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const hasActiveFilters = selectedProjectId !== null || selectedTagIds.size > 0;

  const activeProject = selectedProjectId ? projects.find((p) => p.id === selectedProjectId) : null;
  const activeTags = tags.filter((t) => selectedTagIds.has(t.id));

  const handleClearAll = () => {
    onClearFilters();
    setFilterOpen(false);
  };

  return (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4">
      {/* Sort by */}
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-text-muted shrink-0 text-sm">Sort by</span>
        <select
          value={sortOption}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          className="border-border bg-background-secondary text-text-primary w-auto min-w-0 shrink-0 rounded-lg border pl-2 pr-6 py-1.5 text-sm outline-none focus:border-primary">
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Filter by project & tags */}
      <div className="relative flex shrink-0 items-center gap-1.5" ref={panelRef}>
        <span className="text-text-muted shrink-0 text-sm">Filter by project & tags</span>
        <button
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            aria-label="Open filters"
            aria-expanded={filterOpen}
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background-secondary text-text-secondary transition hover:text-white">
            <Filter size={16} />
            {hasActiveFilters && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />
            )}
          </button>

          {/* Filter panel */}
          {filterOpen && (
          <>
            <div className="fixed inset-0 z-40" aria-hidden onClick={() => setFilterOpen(false)} />
            <div className="border-border bg-background-secondary absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border py-3 shadow-xl">
              {/* Projects */}
              {projects.length > 0 ? (
                <div className="px-4 pb-3">
                  <div className="text-text-muted mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    <FolderOpen size={14} />
                    Projects
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {projects.map((project) => {
                      const isActive = selectedProjectId === project.id;
                      const color = project.color || '#087f8c';
                      return (
                        <button
                          key={project.id}
                          type="button"
                          onClick={() => onProjectChange(isActive ? null : project.id)}
                          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            isActive ? 'text-white' : 'border'
                          }`}
                          style={
                            isActive
                              ? { backgroundColor: color, borderColor: color }
                              : { borderColor: `${color}60` }
                          }>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {project.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Tags */}
              {tags.length > 0 ? (
                <div className="px-4 pb-3">
                  <div className="text-text-muted mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    <TagIconLucide size={14} />
                    Tags
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((tag) => {
                      const isActive = selectedTagIds.has(tag.id);
                      const color = tag.color || '#087f8c';
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() => onTagToggle(tag.id)}
                          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            isActive ? 'text-white' : 'border'
                          }`}
                          style={
                            isActive
                              ? { backgroundColor: color, borderColor: color }
                              : { borderColor: `${color}60` }
                          }>
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {tag.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {projects.length === 0 && tags.length === 0 && (
                <p className="text-text-muted px-4 py-3 text-sm">No projects or tags yet</p>
              )}

              {/* Clear All */}
              {hasActiveFilters && (
                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="text-danger flex w-full items-center justify-center gap-2 py-2 text-sm font-semibold transition hover:bg-background-tertiary">
                    <X size={16} />
                    Clear All Filters
                  </button>
                </div>
              )}
            </div>
          </>
          )}
      </div>

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {activeProject && (
            <button
              type="button"
              onClick={() => onProjectChange(null)}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-80"
              style={{
                backgroundColor: `${activeProject.color || '#087f8c'}30`,
                color: activeProject.color || '#087f8c',
              }}>
              {activeProject.name}
              <X size={12} />
            </button>
          )}
          {activeTags.map((tag) => {
            const color = tag.color || '#087f8c';
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => onTagToggle(tag.id)}
                className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-80"
                style={{ backgroundColor: `${color}30`, color }}>
                {tag.name}
                <X size={12} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
