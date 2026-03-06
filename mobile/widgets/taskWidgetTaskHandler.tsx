/**
 * Task handler for the Android home screen widget.
 * Handles WIDGET_ADDED and WIDGET_UPDATE (render). No button actions — widget is read-only.
 */

import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { TaskWidget } from './TaskWidget';
import { getWidgetNextTaskState } from './widgetState';

const WIDGET_NAME = 'Task';

export async function taskWidgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetAction, widgetInfo, renderWidget } = props;

  if (widgetInfo.widgetName !== WIDGET_NAME) return;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE': {
      const nextTask = await getWidgetNextTaskState();
      renderWidget(<TaskWidget nextTask={nextTask} />);
      break;
    }

    case 'WIDGET_CLICK':
    case 'WIDGET_RESIZED':
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
