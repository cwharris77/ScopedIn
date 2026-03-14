/**
 * TaskCard — composed from reusable sections
 */

import { Colors } from '@/constants/colors';
import { TASK_STATUS, TaskStatus } from '@/constants/tasks';
import { Project, Tag, Task } from '@shared/types';
import { getElapsedSeconds } from '@shared/utils/time';
import { useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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

function TaskCardInner({
  task,
  project,
  tags,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
}: TaskCardProps) {
  const router = useRouter();
  const status = (task.status as TaskStatus) || TASK_STATUS.PENDING;
  const isRunning = status === TASK_STATUS.RUNNING;
  const isCompleted = status === TASK_STATUS.COMPLETED;

  // variance for completed footer — actual_seconds is fixed at completion time, no tick needed
  const elapsedSeconds = getElapsedSeconds(task);
  const expectedSeconds = (task.estimated_minutes || 0) * 60;
  const variance = elapsedSeconds - expectedSeconds;
  const isOver = variance > 0;

  const handleStart = useCallback(() => onStart(task.id), [onStart, task.id]);
  const handlePause = useCallback(() => onPause(task.id), [onPause, task.id]);
  const handleComplete = useCallback(() => onComplete(task.id), [onComplete, task.id]);
  const handleReopen = useCallback(() => onReopen(task.id), [onReopen, task.id]);
  const handleDelete = useCallback((id: string) => onDelete(id), [onDelete]);

  return (
    <Pressable
      onPress={() => router.push(`/view-task?id=${task.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`View task: ${task.name}`}>
      {({ pressed }) => (
        <View
          style={[
            styles.container,
            isCompleted && styles.containerCompleted,
            pressed && styles.containerPressed,
          ]}>
          {project && <TaskCardProjectBar project={project} />}

          <TaskCardHeader
            task={task}
            isCompleted={isCompleted}
            onReopen={handleReopen}
            onDelete={handleDelete}
          />

          {tags && tags.length > 0 && <TaskCardTags tags={tags} />}

          <TaskCardInfoGrid task={task} isRunning={isRunning} isCompleted={isCompleted} />

          {!isCompleted && (
            <TaskCardActions
              isRunning={isRunning}
              onStart={handleStart}
              onPause={handlePause}
              onComplete={handleComplete}
            />
          )}

          {isCompleted && (
            <TaskCardCompletedFooter
              varianceSeconds={variance}
              isOver={isOver}
              onReopen={handleReopen}
            />
          )}
        </View>
      )}
    </Pressable>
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
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
  },
  containerCompleted: {
    opacity: 0.7,
    borderColor: Colors.border,
  },
  containerPressed: {
    opacity: 0.85,
  },
});

export const TaskCard = React.memo(TaskCardInner);
export default TaskCard;
