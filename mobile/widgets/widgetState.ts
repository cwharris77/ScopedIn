/**
 * Widget state persisted to MMKV for the Android home screen widget.
 * Read by the widget task handler when rendering; written by the app when task state changes.
 */

import { mmkv } from '@/lib/storage';
import { logger } from '@shared/utils';

const WIDGET_STATE_KEY = '@scopedin/widget_task_state';
const WIDGET_NEXT_TASK_KEY = '@scopedin/widget_next_task';

export type WidgetTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  estimatedMinutes?: number;
  projectName?: string;
} | null;

export function getWidgetTaskState(): WidgetTaskState {
  try {
    const raw = mmkv.getString(WIDGET_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetTaskState;
  } catch {
    return null;
  }
}

export function setWidgetTaskState(state: WidgetTaskState): void {
  try {
    if (state === null) {
      mmkv.remove(WIDGET_STATE_KEY);
    } else {
      mmkv.set(WIDGET_STATE_KEY, JSON.stringify(state));
    }
  } catch (e) {
    logger.warn('Failed to persist widget state', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

export type WidgetNextTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  projectName?: string;
  status?: string;
  estimatedMinutes?: number;
} | null;

export function getWidgetNextTaskState(): WidgetNextTaskState {
  try {
    const raw = mmkv.getString(WIDGET_NEXT_TASK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetNextTaskState;
  } catch {
    return null;
  }
}

export function setWidgetNextTaskState(state: WidgetNextTaskState): void {
  try {
    if (state === null) {
      mmkv.remove(WIDGET_NEXT_TASK_KEY);
    } else {
      mmkv.set(WIDGET_NEXT_TASK_KEY, JSON.stringify(state));
    }
  } catch (e) {
    logger.warn('Failed to persist widget next task state', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}
