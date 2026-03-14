/**
 * Project color indicator bar on the left edge of a TaskCard
 */

import { Colors } from '@/constants/colors';
import { Project } from '@shared/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface TaskCardProjectBarProps {
  project: Project;
}

function TaskCardProjectBarInner({ project }: TaskCardProjectBarProps) {
  return <View style={[styles.bar, { backgroundColor: project.color || Colors.primary }]} />;
}

export const TaskCardProjectBar = React.memo(TaskCardProjectBarInner);

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    top: 16,
    bottom: 16,
    width: 3,
    borderRadius: 2,
  },
});
