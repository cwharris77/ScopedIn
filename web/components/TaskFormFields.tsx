'use client';

import { useRef } from 'react';
import { TaskPriority, type TaskPriorityName } from '@shared/constants';
import { Tag } from '@shared/types';
import { TagCreatePopover } from './TagCreatePopover';

interface TaskFormFieldsProps {
  tags: Tag[];
  selectedTagIds: Set<string>;
  onTagsChange: (tags: Tag[]) => void;
  onSelectedTagIdsChange: (ids: Set<string>) => void;
  priority: number;
  onPriorityChange: (priority: number) => void;
  hoursStr: string;
  onHoursChange: (hours: string) => void;
  minutesStr: string;
  onMinutesChange: (minutes: string) => void;
  secondsStr?: string;
  onSecondsChange?: (v: string) => void;
  /** When minutes equals this value, show as placeholder (e.g. "30" for add-task default) */
  defaultMinutesPlaceholder?: string;
  /** Elapsed time (edit only) - set showElapsedTime true to display */
  showElapsedTime?: boolean;
  actualHoursStr?: string;
  actualMinutesStr?: string;
  actualSecondsStr?: string;
  onActualHoursChange?: (v: string) => void;
  onActualMinutesChange?: (v: string) => void;
  onActualSecondsChange?: (v: string) => void;
}

const priorityColors: Record<TaskPriorityName, string> = {
  low: 'bg-success',
  medium: 'bg-warning',
  high: 'bg-danger',
};

export function TaskFormFields({
  tags,
  selectedTagIds,
  onTagsChange,
  onSelectedTagIdsChange,
  priority,
  onPriorityChange,
  hoursStr,
  onHoursChange,
  minutesStr,
  onMinutesChange,
  secondsStr = '0',
  onSecondsChange = () => {},
  defaultMinutesPlaceholder,
  showElapsedTime = false,
  actualHoursStr = '0',
  actualMinutesStr = '0',
  actualSecondsStr = '0',
  onActualHoursChange = () => {},
  onActualMinutesChange = () => {},
  onActualSecondsChange = () => {},
}: TaskFormFieldsProps) {
  const hoursRef = useRef<HTMLInputElement>(null);
  const minutesRef = useRef<HTMLInputElement>(null);

  return (
    <>
      {/* Tags */}
      <div>
        <label className="text-text-secondary mb-2 block text-sm">Tags</label>
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap gap-3">
            {tags.map((tag) => {
              const isSelected = selectedTagIds.has(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => {
                    onSelectedTagIdsChange(
                      (() => {
                        const next = new Set(selectedTagIds);
                        if (next.has(tag.id)) next.delete(tag.id);
                        else next.add(tag.id);
                        return next;
                      })()
                    );
                  }}
                  className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                    isSelected
                      ? 'text-white'
                      : 'bg-background-tertiary text-text-secondary hover:text-white'
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: tag.color || '#087f8c',
                          outline: `1px solid ${tag.color || '#087f8c'}`,
                          outlineOffset: '2px',
                        }
                      : { outline: `1px solid ${tag.color || '#087f8c'}`, outlineOffset: '2px' }
                  }>
                  {tag.name}
                </button>
              );
            })}
          </div>
          <div className="flex-shrink-0">
            <TagCreatePopover
              onTagCreated={(tag) => {
                onTagsChange([...tags, tag].toSorted((a, b) => a.name.localeCompare(b.name)));
                onSelectedTagIdsChange(new Set([...selectedTagIds, tag.id]));
              }}
            />
          </div>
        </div>
      </div>

      {/* Priority */}
      <div className="flex w-full flex-col">
        <label className="text-text-secondary mb-2 block text-sm">Priority</label>
        <div className="flex justify-center gap-2">
          {(Object.entries(TaskPriority) as [TaskPriorityName, number][]).map(([pName, pValue]) => (
            <button
              key={pName}
              type="button"
              onClick={() => onPriorityChange(pValue)}
              className={`w-1/3 rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${
                priority === pValue
                  ? `${priorityColors[pName]} text-white`
                  : 'bg-background-tertiary text-text-secondary hover:text-white'
              }`}>
              {pName}
            </button>
          ))}
        </div>
      </div>

      {/* Duration */}
      <div>
        <label className="text-text-secondary mb-2 block text-sm">Estimated Duration</label>
        <div className="flex gap-3">
          <div
            onClick={() => hoursRef.current?.focus()}
            className="border-border flex flex-1 cursor-text flex-col items-center rounded-xl border bg-background px-3 py-2">
            <span className="text-text-muted text-xs uppercase tracking-wide">Hours</span>
            <input
              ref={hoursRef}
              type="text"
              inputMode="numeric"
              value={hoursStr === '0' ? '' : hoursStr}
              placeholder="0"
              onChange={(e) => onHoursChange(e.target.value.replace(/\D/g, ''))}
              onBlur={() =>
                onHoursChange(String(Math.min(10, Math.max(0, parseInt(hoursStr) || 0))))
              }
              className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
            />
          </div>
          <div
            onClick={() => minutesRef.current?.focus()}
            className="border-border flex flex-1 cursor-text flex-col items-center rounded-xl border bg-background px-3 py-2">
            <span className="text-text-muted text-xs uppercase tracking-wide">Minutes</span>
            <input
              ref={minutesRef}
              type="text"
              inputMode="numeric"
              value={
                minutesStr === '0' ||
                (defaultMinutesPlaceholder && minutesStr === defaultMinutesPlaceholder)
                  ? ''
                  : minutesStr
              }
              placeholder={defaultMinutesPlaceholder ?? '0'}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '');
                if (v === '' || parseInt(v) <= 59) onMinutesChange(v);
              }}
              onBlur={() =>
                onMinutesChange(
                  String(
                    Math.min(
                      59,
                      Math.max(
                        0,
                        parseInt(minutesStr) ||
                          (defaultMinutesPlaceholder ? parseInt(defaultMinutesPlaceholder, 10) : 0)
                      )
                    )
                  )
                )
              }
              className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
            />
          </div>
          <div
            onClick={() => document.querySelector<HTMLInputElement>('[data-est-seconds]')?.focus()}
            className="border-border flex flex-1 cursor-text flex-col items-center rounded-xl border bg-background px-3 py-2">
            <span className="text-text-muted text-xs uppercase tracking-wide">Seconds</span>
            <input
              data-est-seconds
              type="text"
              inputMode="numeric"
              value={secondsStr === '0' ? '' : secondsStr}
              placeholder="0"
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '');
                if (v === '' || parseInt(v) <= 59) onSecondsChange(v);
              }}
              onBlur={() =>
                onSecondsChange(String(Math.min(59, Math.max(0, parseInt(secondsStr) || 0))))
              }
              className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
            />
          </div>
        </div>
        {(() => {
          const h = parseInt(hoursStr) || 0;
          const m =
            parseInt(minutesStr) ||
            (defaultMinutesPlaceholder ? parseInt(defaultMinutesPlaceholder, 10) : 0);
          const s = parseInt(secondsStr) || 0;
          const totalHours = h + m / 60 + s / 3600;
          return totalHours > 10 ? (
            <p className="text-danger mt-2 text-sm">
              10 is the max value. Consider breaking this into smaller tasks.
            </p>
          ) : null;
        })()}
      </div>

      {/* Elapsed Time (edit mode only) */}
      {showElapsedTime && (
        <div>
          <label className="text-text-secondary mb-2 block text-sm">Elapsed Time</label>
          <div className="flex gap-3">
            <div className="border-border flex flex-1 flex-col items-center rounded-xl border bg-background px-3 py-2">
              <span className="text-text-muted text-xs uppercase tracking-wide">Hours</span>
              <input
                type="text"
                inputMode="numeric"
                value={actualHoursStr === '0' ? '' : actualHoursStr}
                placeholder="0"
                onChange={(e) => onActualHoursChange(e.target.value.replace(/\D/g, ''))}
                onBlur={() =>
                  onActualHoursChange(
                    String(Math.min(10, Math.max(0, parseInt(actualHoursStr) || 0)))
                  )
                }
                className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
              />
            </div>
            <div className="border-border flex flex-1 flex-col items-center rounded-xl border bg-background px-3 py-2">
              <span className="text-text-muted text-xs uppercase tracking-wide">Minutes</span>
              <input
                type="text"
                inputMode="numeric"
                value={actualMinutesStr === '0' ? '' : actualMinutesStr}
                placeholder="0"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '');
                  if (v === '' || parseInt(v) <= 59) onActualMinutesChange(v);
                }}
                onBlur={() =>
                  onActualMinutesChange(
                    String(Math.min(59, Math.max(0, parseInt(actualMinutesStr) || 0)))
                  )
                }
                className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
              />
            </div>
            <div className="border-border flex flex-1 flex-col items-center rounded-xl border bg-background px-3 py-2">
              <span className="text-text-muted text-xs uppercase tracking-wide">Seconds</span>
              <input
                type="text"
                inputMode="numeric"
                value={actualSecondsStr === '0' ? '' : actualSecondsStr}
                placeholder="0"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '');
                  if (v === '' || parseInt(v) <= 59) onActualSecondsChange(v);
                }}
                onBlur={() =>
                  onActualSecondsChange(
                    String(Math.min(59, Math.max(0, parseInt(actualSecondsStr) || 0)))
                  )
                }
                className="w-full min-w-0 bg-transparent text-center text-3xl font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-primary/50 placeholder:text-text-muted"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
