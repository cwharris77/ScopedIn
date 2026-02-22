/**
 * TaskCard — composed from reusable sections
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS, TaskStatus } from '@/constants/tasks';
import { Project, Tag, Task } from '@/lib/supabase';
import { getElapsedSeconds } from '@shared/utils/time';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { TaskCardActions } from './TaskCardActions';
import { TaskCardCompletedFooter } from './TaskCardCompletedFooter';
import { TaskCardHeader } from './TaskCardHeader';
import { TaskCardInfoGrid } from './TaskCardInfoGrid';
import { TaskCardProjectBar } from './TaskCardProjectBar';
import { TaskCardTags } from './TaskCardTags';

export interface TaskCardProps {
  task: Task;
  project?: Project | null;
  tags?: Tag[];
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({
  task,
  project,
  tags,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
}: TaskCardProps) {
  const [, setTick] = useState(0);

  const status = (task.status as TaskStatus) || TASK_STATUS.PENDING;
  const isRunning = status === TASK_STATUS.RUNNING;
  const isCompleted = status === TASK_STATUS.COMPLETED;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const elapsedSeconds = getElapsedSeconds(task);
  const expectedSeconds = (task.estimated_minutes || 0) * 60;
  const variance = elapsedSeconds - expectedSeconds;
  const isOver = variance > 0;

  const elapsedColor = !isCompleted ? Colors.textMuted : isOver ? Colors.danger : Colors.success;

  return (
    <View style={[styles.container, isCompleted && styles.containerCompleted]}>
      {project && <TaskCardProjectBar project={project} />}

      <TaskCardHeader
        task={task}
        isCompleted={isCompleted}
        onReopen={onReopen}
        onDelete={onDelete}
      />

      {tags && tags.length > 0 && <TaskCardTags tags={tags} />}

      <TaskCardInfoGrid
        task={task}
        elapsedSeconds={elapsedSeconds}
        isRunning={isRunning}
        isCompleted={isCompleted}
        elapsedColor={elapsedColor}
      />

      {!isCompleted && (
        <TaskCardActions
          taskId={task.id}
          isRunning={isRunning}
          onStart={onStart}
          onPause={onPause}
          onComplete={onComplete}
        />
      )}

      {isCompleted && (
        <TaskCardCompletedFooter
          varianceSeconds={variance}
          isOver={isOver}
          onReopen={() => onReopen(task.id)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 24,
    padding: 20,
    marginHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  containerCompleted: {
    opacity: 0.7,
    borderColor: Colors.border,
  },
});

export default TaskCard;
