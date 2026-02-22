/**
 * Event origin — drives default colors. Tasks created in ScopedIn vs imported
 * from Google/Outlook get different default colors. Future: tasks.import_source column.
 */
export type EventOrigin = 'scopedin' | 'google' | 'outlook' | 'apple';

/**
 * Normalized calendar event — used by web and mobile calendar views.
 * origin drives default color (getEventSourceColor). Tasks: origin from
 * task.import_source ?? 'scopedin'. External events: origin = provider.
 */
export type CalendarEvent = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  source: 'task' | 'external';
  /** Drives default color. ScopedIn-created = 'scopedin'; imported = provider; external = provider. */
  origin: EventOrigin;
  taskId?: string;
  resource?: {
    priority?: number;
    projectId?: string | null;
    status?: string | null;
  };
};
