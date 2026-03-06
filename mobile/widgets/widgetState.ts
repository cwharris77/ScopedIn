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
