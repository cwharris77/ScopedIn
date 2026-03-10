/**
 * Shared header for list and calendar views: ScopedIn title + view toggle.
 */

import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface TasksHeaderProps {
  activeView: 'list' | 'calendar';
  /** Hide the toggle (list view hides it when there are no tasks) */
  showViewToggle: boolean;
  onSwitchToList?: () => void;
  onSwitchToCalendar?: () => void;
}

export const TasksHeader = React.memo(function TasksHeader({
  activeView,
  showViewToggle,
  onSwitchToList,
  onSwitchToCalendar,
}: TasksHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        <Text style={styles.title} numberOfLines={1}>
          Scoped<Text style={styles.titleAccent}>In</Text>
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          MASTER YOUR ESTIMATION
        </Text>
      </View>
      {showViewToggle && (
        <View style={styles.viewToggle}>
          <Pressable
            onPress={activeView === 'calendar' ? undefined : onSwitchToCalendar}
            accessibilityRole="button"
            accessibilityState={{ selected: activeView === 'calendar' }}
            accessibilityLabel="Calendar view"
            style={[styles.toggleButton, activeView === 'calendar' && styles.toggleActive]}>
            <Ionicons
              name="calendar-outline"
              size={22}
              color={activeView === 'calendar' ? '#fff' : Colors.textMuted}
            />
          </Pressable>
          <Pressable
            onPress={activeView === 'list' ? undefined : onSwitchToList}
            accessibilityRole="button"
            accessibilityState={{ selected: activeView === 'list' }}
            accessibilityLabel="List view"
            style={[styles.toggleButton, activeView === 'list' && styles.toggleActive]}>
            <Ionicons
              name="list-outline"
              size={22}
              color={activeView === 'list' ? '#fff' : Colors.textMuted}
            />
          </Pressable>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -1,
  },
  titleAccent: {
    color: Colors.primary,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 10,
    padding: 4,
  },
  toggleButton: {
    padding: 8,
    borderRadius: 8,
  },
  toggleActive: {
    backgroundColor: Colors.primary,
  },
});
