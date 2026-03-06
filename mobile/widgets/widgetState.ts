/**
 * Widget state persisted to AsyncStorage for the Android home screen widget.
 * Read by the widget task handler when rendering; written by the app when task state changes.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const WIDGET_STATE_KEY = '@scopedin/widget_task_state';

export type WidgetTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  estimatedMinutes?: number;
  projectName?: string;
  elapsedSeconds: number;
  startedAt: string; // ISO timestamp
} | null;

export async function getWidgetTaskState(): Promise<WidgetTaskState> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetTaskState;
  } catch {
    return null;
  }
}

export async function setWidgetTaskState(state: WidgetTaskState): Promise<void> {
  try {
    if (state === null) {
      await AsyncStorage.removeItem(WIDGET_STATE_KEY);
    } else {
      await AsyncStorage.setItem(WIDGET_STATE_KEY, JSON.stringify(state));
    }
  } catch (e) {
    console.warn('Failed to persist widget state:', e);
  }
}

const WIDGET_NEXT_TASK_KEY = '@scopedin/widget_next_task';

export type WidgetNextTaskState = {
  taskId: string;
  taskName: string;
  priority?: 'low' | 'medium' | 'high';
  projectName?: string;
} | null;

export async function getWidgetNextTaskState(): Promise<WidgetNextTaskState> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_NEXT_TASK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetNextTaskState;
  } catch {
    return null;
  }
}

export async function setWidgetNextTaskState(state: WidgetNextTaskState): Promise<void> {
  try {
    if (state === null) {
      await AsyncStorage.removeItem(WIDGET_NEXT_TASK_KEY);
    } else {
      await AsyncStorage.setItem(WIDGET_NEXT_TASK_KEY, JSON.stringify(state));
    }
  } catch (e) {
    console.warn('Failed to persist widget next task state:', e);
  }
}
