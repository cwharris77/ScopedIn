/**
 * Task handler for the Android home screen widget.
 * Handles WIDGET_ADDED, WIDGET_UPDATE (render), WIDGET_CLICK (Pause/Complete).
 */

import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { supabase } from '@/lib/supabase';
import { TaskWidget } from './TaskWidget';
import { getWidgetTaskState, getWidgetNextTaskState, setWidgetTaskState } from './widgetState';

const WIDGET_NAME = 'Task';

export async function taskWidgetTaskHandler(props: WidgetTaskHandlerProps) {
  const { widgetAction, widgetInfo, renderWidget } = props;

  if (widgetInfo.widgetName !== WIDGET_NAME) return;

  switch (widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE': {
      const [state, nextTask] = await Promise.all([
        getWidgetTaskState(),
        getWidgetNextTaskState(),
      ]);
      renderWidget(<TaskWidget state={state} nextTask={nextTask} />);
      break;
    }

    case 'WIDGET_CLICK': {
      const clickAction = props.clickAction;
      const clickActionData = props.clickActionData as { taskId?: string } | undefined;
      const taskId = clickActionData?.taskId;

      if (clickAction === 'PAUSE_TASK' && taskId) {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id;
        if (userId) {
          await supabase.rpc('pause_task', {
            p_task_id: taskId,
            p_user_id: userId,
          });
        }
        await setWidgetTaskState(null);
        const nextTask = await getWidgetNextTaskState();
        requestWidgetUpdate({
          widgetName: WIDGET_NAME,
          renderWidget: () => <TaskWidget state={null} nextTask={nextTask} />,
        });
      } else if (clickAction === 'COMPLETE_TASK' && taskId) {
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData?.session?.user?.id;
        if (userId) {
          await supabase.rpc('complete_task', {
            p_task_id: taskId,
            p_user_id: userId,
          });
        }
        await setWidgetTaskState(null);
        const nextTask = await getWidgetNextTaskState();
        requestWidgetUpdate({
          widgetName: WIDGET_NAME,
          renderWidget: () => <TaskWidget state={null} nextTask={nextTask} />,
        });
      }
      // OPEN_APP is handled by the library
      break;
    }

    case 'WIDGET_RESIZED':
    case 'WIDGET_DELETED':
    default:
      break;
  }
}
