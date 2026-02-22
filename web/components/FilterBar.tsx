'use client';

import { PRIORITY_COLORS_HEX } from '@shared/constants/calendar';
import { SORT_OPTIONS, type SortOption, type TaskPriorityName } from '@shared/constants';
import { Project, Tag } from '@shared/types';
import { ChevronDown, Filter, FolderOpen, Search, Tag as TagIconLucide, X } from 'lucide-react';
import { useRef, useState } from 'react';

const PRIORITY_OPTIONS: TaskPriorityName[] = ['low', 'medium', 'high'];

interface FilterBarProps {
  tags: Tag[];
  projects: Project[];
  selectedTagIds: Set<string>;
  selectedProjectIds: Set<string>;
  selectedPriorities: Set<TaskPriorityName>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onTagToggle: (tagId: string) => void;
  onProjectToggle: (projectId: string) => void;
  onPriorityToggle: (priority: TaskPriorityName) => void;
  onClearFilters: () => void;
  sortOption: SortOption;
  onSortChange: (sort: SortOption) => void;
}

export function FilterBar({
  tags,
  projects,
  selectedTagIds,
  selectedProjectIds,
  selectedPriorities,
  searchQuery,
  onSearchChange,
  onTagToggle,
  onProjectToggle,
  onPriorityToggle,
  onClearFilters,
  sortOption,
  onSortChange,
}: FilterBarProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedProjectIds.size > 0 ||
    selectedTagIds.size > 0 ||
    selectedPriorities.size > 0;

  const activeProjects = projects.filter((p) => selectedProjectIds.has(p.id));
  const activeTags = tags.filter((t) => selectedTagIds.has(t.id));

  const handleClearAll = () => {
    onSearchChange('');
    onClearFilters();
    setFilterOpen(false);
  };

  return (
    <div className="flex flex-col gap-4 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-4">
      {/* Left: Search + active filter chips (under title on large screens) */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 md:max-w-md">
        <div className="relative flex min-w-0">
          <Search
            size={16}
            className="text-text-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 shrink-0"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks…"
            aria-label="Search tasks by name or description"
            className="border-border bg-background-secondary text-text-primary placeholder:text-text-muted w-full rounded-lg border pl-9 pr-3 py-1.5 text-sm outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50"
          />
        </div>
        {hasActiveFilters && (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {activeProjects.map((project) => {
              const color = project.color || '#087f8c';
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onProjectToggle(project.id)}
                  className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-80"
                  style={{ backgroundColor: `${color}30`, color }}>
                  {project.name}
                  <X size={12} />
                </button>
              );
            })}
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
            {Array.from(selectedPriorities).map((p) => {
              const color = PRIORITY_COLORS_HEX[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPriorityToggle(p)}
                  className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-80"
                  style={{ backgroundColor: `${color}30`, color }}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                  <X size={12} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Sort by & Filter by */}
      <div className="flex shrink-0 flex-col gap-2">
        <div className="flex w-full min-w-[140px] items-center justify-between gap-3">
          <span className="text-text-muted w-14 shrink-0 text-sm">Sort by</span>
          <div className="relative flex shrink-0">
            <select
              value={sortOption}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="border-border bg-background-secondary text-text-primary w-max min-w-0 appearance-none rounded-lg border py-1.5 pl-2.5 pr-8 text-sm outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/50">
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="text-text-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
            />
          </div>
        </div>
        <div
          className="relative flex w-full min-w-[140px] items-center justify-between gap-3"
          ref={panelRef}>
          <span className="text-text-muted w-14 shrink-0 text-sm">Filters</span>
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
              <div
                className="fixed inset-0 z-40"
                aria-hidden
                onClick={() => setFilterOpen(false)}
              />
              <div className="border-border bg-background-secondary absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border py-3 shadow-xl">
                {/* Priority */}
                <div className="px-4 pb-3">
                  <div className="text-text-muted mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                    Priority
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRIORITY_OPTIONS.map((p) => {
                      const isActive = selectedPriorities.has(p);
                      const color = PRIORITY_COLORS_HEX[p];
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onPriorityToggle(p)}
                          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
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
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Projects */}
                {projects.length > 0 ? (
                  <div className="px-4 pb-3">
                    <div className="text-text-muted mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                      <FolderOpen size={14} />
                      Projects
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {projects.map((project) => {
                        const isActive = selectedProjectIds.has(project.id);
                        const color = project.color || '#087f8c';
                        return (
                          <button
                            key={project.id}
                            type="button"
                            onClick={() => onProjectToggle(project.id)}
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
      </div>
    </div>
  );
}
