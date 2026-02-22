/**
 * Project color indicator bar on the left edge of a TaskCard
 */

import { Colors } from '@/constants/colors';
import { Project } from '@/lib/supabase';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface TaskCardProjectBarProps {
  project: Project;
}

export function TaskCardProjectBar({ project }: TaskCardProjectBarProps) {
  return <View style={[styles.bar, { backgroundColor: project.color || Colors.primary }]} />;
}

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
