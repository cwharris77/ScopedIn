'use no memo';

/**
 * Android home screen widget: shows the most recently updated task.
 * Tapping anywhere opens the app.
 */

import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetNextTaskState } from './widgetState';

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

function priorityColor(priority?: 'low' | 'medium' | 'high'): string {
  return priority ? PRIORITY_COLORS[priority] : COLORS.primary;
}

export type TaskWidgetProps = {
  nextTask: WidgetNextTaskState;
};

export function TaskWidget({ nextTask }: TaskWidgetProps) {
  const accentColor = priorityColor(nextTask?.priority);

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
            justifyContent: 'center',
          } as any
        }>
        {nextTask ? (
          <FlexWidget style={{ flexDirection: 'column' } as any}>
            {/* Priority dot + status row */}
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
                text={
                  [
                    nextTask.status === 'running' ? 'In Progress' : null,
                    nextTask.priority,
                    nextTask.projectName,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'No priority'
                }
                style={{ fontSize: 11, color: COLORS.textSecondary } as any}
              />
            </FlexWidget>

            {/* Task name */}
            <TextWidget
              text={nextTask.taskName}
              style={{ fontSize: 15, color: COLORS.text, maxLines: 2, marginTop: 6 } as any}
            />

            {/* Estimated time */}
            {nextTask.estimatedMinutes != null ? (
              <TextWidget
                text={`Est. ${nextTask.estimatedMinutes} min`}
                style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 4 } as any}
              />
            ) : null}
          </FlexWidget>
        ) : (
          <TextWidget
            text="No tasks yet"
            style={{ fontSize: 15, color: COLORS.textSecondary } as any}
          />
        )}
      </FlexWidget>
    </FlexWidget>
  );
}
