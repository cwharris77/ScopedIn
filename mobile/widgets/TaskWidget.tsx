'use no memo';

/**
 * Android home screen widget: shows active task with elapsed time and controls,
 * or the next queued task when idle. Clicking anywhere opens the app.
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetTaskState, WidgetNextTaskState } from './widgetState';

const COLORS = {
  background: '#181922',
  backgroundCard: '#1f2937',
  text: '#f3f4f6',
  textSecondary: '#9ca3af',
  primary: '#087f8c',
};

const PRIORITY_COLORS = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#EF4444',
};

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}

function priorityColor(priority?: 'low' | 'medium' | 'high'): string {
  return priority ? PRIORITY_COLORS[priority] : COLORS.primary;
}

export type TaskWidgetProps = {
  state: WidgetTaskState;
  nextTask: WidgetNextTaskState;
};

export function TaskWidget({ state, nextTask }: TaskWidgetProps) {
  const running = state != null;
  const accentColor = running ? priorityColor(state.priority) : priorityColor(nextTask?.priority);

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
          flexDirection: 'row',
        } as any
      }>
      {/* Left accent bar */}
      <FlexWidget
        style={
          {
            width: 4,
            height: 'match_parent',
            backgroundColor: accentColor,
            borderTopLeftRadius: 16,
            borderBottomLeftRadius: 16,
          } as any
        }
      />

      {/* Main content */}
      <FlexWidget
        style={
          {
            flex: 1,
            padding: 14,
            flexDirection: 'column',
            justifyContent: 'space-between',
          } as any
        }>
        {running ? (
          <FlexWidget style={{ flexDirection: 'column', flex: 1 } as any}>
            {/* Header: priority dot + project */}
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' } as any}>
              <FlexWidget
                style={
                  {
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: accentColor,
                    marginRight: 6,
                  } as any
                }
              />
              <TextWidget
                text={[state.priority, state.projectName].filter(Boolean).join(' · ')}
                style={{ fontSize: 11, color: COLORS.textSecondary } as any}
              />
            </FlexWidget>

            {/* Elapsed time hero */}
            <TextWidget
              text={formatElapsed(state.elapsedSeconds)}
              style={{ fontSize: 26, color: COLORS.primary, marginTop: 4 } as any}
            />

            {/* Task name */}
            <TextWidget
              text={state.taskName}
              style={{ fontSize: 14, color: COLORS.text, maxLines: 2, marginTop: 2 } as any}
            />

            {/* Buttons */}
            <FlexWidget style={{ flexDirection: 'row', marginTop: 10 } as any}>
              <FlexWidget
                clickAction="PAUSE_TASK"
                clickActionData={{ taskId: state.taskId }}
                style={
                  {
                    flex: 1,
                    backgroundColor: COLORS.backgroundCard,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 8,
                  } as any
                }>
                <TextWidget text="⏸ Pause" style={{ fontSize: 13, color: COLORS.text } as any} />
              </FlexWidget>
              <FlexWidget
                clickAction="COMPLETE_TASK"
                clickActionData={{ taskId: state.taskId }}
                style={
                  {
                    flex: 1,
                    backgroundColor: COLORS.primary,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  } as any
                }>
                <TextWidget text="✓ Done" style={{ fontSize: 13, color: COLORS.text } as any} />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>
        ) : (
          <FlexWidget style={{ flexDirection: 'column', flex: 1 } as any}>
            {/* Idle: Up next label */}
            <TextWidget
              text="UP NEXT"
              style={{ fontSize: 10, color: COLORS.textSecondary, letterSpacing: 1 } as any}
            />

            {nextTask ? (
              <FlexWidget style={{ flexDirection: 'column' } as any}>
                {/* Header: priority dot + project */}
                <FlexWidget
                  style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 } as any}>
                  <FlexWidget
                    style={
                      {
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: accentColor,
                        marginRight: 6,
                      } as any
                    }
                  />
                  <TextWidget
                    text={[nextTask.priority, nextTask.projectName].filter(Boolean).join(' · ')}
                    style={{ fontSize: 11, color: COLORS.textSecondary } as any}
                  />
                </FlexWidget>

                {/* Task name */}
                <TextWidget
                  text={nextTask.taskName}
                  style={{ fontSize: 15, color: COLORS.text, maxLines: 2, marginTop: 4 } as any}
                />
              </FlexWidget>
            ) : (
              <TextWidget
                text="Nothing queued"
                style={{ fontSize: 15, color: COLORS.textSecondary, marginTop: 6 } as any}
              />
            )}

            {/* Open App button */}
            <FlexWidget style={{ marginTop: 10 } as any}>
              <FlexWidget
                clickAction="OPEN_APP"
                style={
                  {
                    backgroundColor: COLORS.backgroundCard,
                    borderRadius: 8,
                    padding: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                  } as any
                }>
                <TextWidget text="Open App" style={{ fontSize: 13, color: COLORS.text } as any} />
              </FlexWidget>
            </FlexWidget>
          </FlexWidget>
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
