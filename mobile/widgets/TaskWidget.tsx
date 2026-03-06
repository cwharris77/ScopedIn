'use no memo';

/**
 * Android home screen widget: shows active task with details, or "Tap to start tracking".
 * Clicking anywhere opens the app; Pause/Complete buttons have their own actions.
 * No timer — updates when app opens or task changes.
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetTaskState } from './widgetState';

const COLORS = {
  background: '#181922',
  backgroundCard: '#1f2937',
  text: '#f3f4f6',
  textSecondary: '#9ca3af',
  primary: '#087f8c',
  border: '#433e3f',
};

export type TaskWidgetProps = {
  state: WidgetTaskState;
};

export function TaskWidget({ state }: TaskWidgetProps) {
  const running = state != null;

  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={
        {
          flex: 1,
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: COLORS.background,
          borderRadius: 16,
          padding: 16,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
        } as any
      }>
      {running ? (
        <FlexWidget
          style={
            {
              flexDirection: 'column',
              flex: 1,
              width: '100%',
              alignItems: 'center',
            } as any
          }>
          <FlexWidget
            style={
              {
                flex: 1,
                width: '100%',
                alignItems: 'center',
              } as any
            }>
            <TextWidget
              text={state.taskName}
              style={
                {
                  fontSize: 16,
                  color: COLORS.text,
                  maxLines: 2,
                } as any
              }
            />
            {(state.priority || state.estimatedMinutes != null || state.projectName) && (
              <FlexWidget style={{ marginTop: 8 } as any}>
                <TextWidget
                  text={[
                    state.priority && `Priority: ${state.priority}`,
                    state.estimatedMinutes != null && `Est. ${state.estimatedMinutes} min`,
                    state.projectName,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  style={{ fontSize: 12, color: COLORS.textSecondary } as any}
                />
              </FlexWidget>
            )}
          </FlexWidget>
          <FlexWidget
            style={
              {
                flexDirection: 'row',
                width: '100%',
              } as any
            }>
            <FlexWidget
              clickAction="PAUSE_TASK"
              clickActionData={{ taskId: state.taskId }}
              style={
                {
                  flex: 1,
                  backgroundColor: COLORS.backgroundCard,
                  borderRadius: 8,
                  padding: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                } as any
              }>
              <TextWidget text="Pause" style={{ fontSize: 14, color: COLORS.text } as any} />
            </FlexWidget>
            <FlexWidget
              clickAction="COMPLETE_TASK"
              clickActionData={{ taskId: state.taskId }}
              style={
                {
                  flex: 1,
                  backgroundColor: COLORS.primary,
                  borderRadius: 8,
                  padding: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                } as any
              }>
              <TextWidget text="Complete" style={{ fontSize: 14, color: COLORS.text } as any} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget
          style={
            {
              flexDirection: 'column',
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              minHeight: 80,
            } as any
          }>
          <TextWidget
            text="Tap to start tracking"
            style={{ fontSize: 16, color: COLORS.text } as any}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}
