/**
 * Restricted context for logging to ensure consistency and type safety.
 * Add new allowed fields here as needed.
 */
export interface LogContext {
  userId?: string;
  taskId?: string | number;
  componentName?: string;
  viewName?: string;
  action?: string;
  errorSnapshot?: any;
  retryCount?: number;
  metadata?: Record<string, any>;
  // Catch-all for extra data, currently allowed but should be minimized
  [key: string]:
    | string
    | number
    | boolean
    | undefined
    | Record<string, any>
    | null;
}
