/**
 * List view for tasks — includes FilterBar (sort + filters). Calendar view has no filters.
 */

import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { SortOption, type TaskPriorityName } from '@/constants/tasks';
import type { Project, Tag, Task } from '@shared/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

type ListItem = { type: 'task'; task: Task } | { type: 'section'; title: string; count: number };

type GetTagsForTask = (taskId: string) => Tag[];

interface TasksListViewProps {
  activeTasks: Task[];
  completedTasks: Task[];
  allTasksCount: number;
  tags: Tag[];
  projects: Project[];
  getTagsForTask: GetTagsForTask;
  projectMap: Map<string, Project>;
  selectedTagIds: Set<string>;
  selectedProjectIds: Set<string>;
  selectedPriorities: Set<TaskPriorityName>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortBy: SortOption;
  onTagToggle: (tagId: string) => void;
  onProjectToggle: (projectId: string) => void;
  onPriorityToggle: (priority: TaskPriorityName) => void;
  onClearFilters: () => void;
  onClearAllFilters?: () => void;
  filterPopoverOpen?: boolean;
  onFilterPopoverOpenChange?: (open: boolean) => void;
  onSortChange: (sort: SortOption) => void;
  onViewModeChange: (mode: 'calendar') => void;
  onStart: (id: string) => void;
  onPause: (id: string) => void;
  onComplete: (id: string) => void;
  onReopen: (id: string) => void;
  onDelete: (id: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  isOffline?: boolean;
}

export function TasksListView({
  activeTasks,
  completedTasks,
  allTasksCount,
  tags,
  projects,
  getTagsForTask,
  projectMap,
  selectedTagIds,
  selectedProjectIds,
  selectedPriorities,
  searchQuery,
  onSearchChange,
  sortBy,
  onTagToggle,
  onProjectToggle,
  onPriorityToggle,
  onClearFilters,
  onClearAllFilters,
  filterPopoverOpen,
  onFilterPopoverOpenChange,
  onSortChange,
  onViewModeChange,
  onStart,
  onPause,
  onComplete,
  onReopen,
  onDelete,
  onRefresh,
  refreshing = false,
  isOffline = false,
}: TasksListViewProps) {
  const renderSectionHeader = (title: string, count: number) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.countBadge}>
        <Text style={styles.countText}>{count}</Text>
      </View>
    </View>
  );

  const renderEmptyState = () => {
    if (isOffline) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Ionicons name="cloud-offline-outline" size={48} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No connection</Text>
          <Text style={styles.emptySubtitle}>
            Your tasks will appear when you&apos;re back online
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <View style={styles.emptyIcon}>
          <Ionicons name="time-outline" size={48} color={Colors.textMuted} />
        </View>
        <Text style={styles.emptyTitle}>Your timeline is empty</Text>
        <Text style={styles.emptySubtitle}>Add a task to start tracking</Text>
      </View>
    );
  };

  const renderFilteredEmpty = () => (
    <View style={styles.emptyState}>
      <Ionicons name="filter-outline" size={48} color={Colors.textMuted} />
      <Text style={styles.emptyTitle}>No tasks match filter</Text>
      <Pressable onPress={onClearAllFilters ?? onClearFilters}>
        <Text style={styles.resetFilter}>Reset Filter</Text>
      </Pressable>
    </View>
  );

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) => {
      if (item.type === 'section') {
        return renderSectionHeader(item.title, item.count);
      }
      return (
        <TaskCard
          task={item.task}
          project={item.task.project_id ? projectMap.get(item.task.project_id) : null}
          tags={getTagsForTask(item.task.id)}
          onStart={onStart}
          onPause={onPause}
          onComplete={onComplete}
          onReopen={onReopen}
          onDelete={onDelete}
        />
      );
    },
    [projectMap, getTagsForTask, onStart, onPause, onComplete, onReopen, onDelete]
  );

  const ItemSeparator = useCallback(
    ({ leadingItem }: { leadingItem: ListItem }) =>
      leadingItem.type === 'task' ? <View style={styles.separator} /> : null,
    []
  );

  const listData = useMemo<ListItem[]>(() => {
    const items: ListItem[] = [];
    if (activeTasks.length > 0) {
      items.push({ type: 'section', title: 'Active', count: activeTasks.length });
      activeTasks.forEach((task) => items.push({ type: 'task', task }));
    }
    if (completedTasks.length > 0) {
      items.push({ type: 'section', title: 'Completed', count: completedTasks.length });
      completedTasks.forEach((task) => items.push({ type: 'task', task }));
    }
    return items;
  }, [activeTasks, completedTasks]);

  const listHeaderContent = (
    <>
      {allTasksCount === 0 && renderEmptyState()}
      {allTasksCount > 0 &&
        activeTasks.length === 0 &&
        completedTasks.length === 0 &&
        renderFilteredEmpty()}
    </>
  );

  return (
    <View style={styles.listWrapper}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1}>
            Scoped<Text style={styles.titleAccent}>In</Text>
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            MASTER YOUR ESTIMATION
          </Text>
        </View>
        {allTasksCount > 0 && (
          <View style={styles.viewToggle}>
            <Pressable
              onPress={() => onViewModeChange('calendar')}
              accessibilityRole="button"
              accessibilityState={{ selected: false }}
              accessibilityLabel="Calendar view"
              style={styles.toggleButton}>
              <Ionicons name="calendar-outline" size={22} color={Colors.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => {}}
              accessibilityRole="button"
              accessibilityState={{ selected: true }}
              accessibilityLabel="List view"
              style={[styles.toggleButton, styles.toggleActive]}>
              <Ionicons name="list-outline" size={22} color="#fff" />
            </Pressable>
          </View>
        )}
      </View>

      {allTasksCount > 0 && (
        <FilterBar
          tags={tags}
          selectedTagIds={selectedTagIds}
          selectedProjectIds={selectedProjectIds}
          selectedPriorities={selectedPriorities}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onTagToggle={onTagToggle}
          onProjectToggle={onProjectToggle}
          onPriorityToggle={onPriorityToggle}
          onClearFilters={onClearFilters}
          filterPopoverOpen={filterPopoverOpen}
          onFilterPopoverOpenChange={onFilterPopoverOpenChange}
          sortBy={sortBy}
          onSortChange={onSortChange}
          itemCount={activeTasks.length + completedTasks.length}
          projects={projects}
        />
      )}

      <FlatList
        data={listData}
        contentInsetAdjustmentBehavior="automatic"
        renderItem={renderItem}
        keyExtractor={(item) => (item.type === 'section' ? `section-${item.title}` : item.task.id)}
        ListHeaderComponent={listHeaderContent}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ItemSeparator}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.primary}
            />
          ) : undefined
        }
        showsVerticalScrollIndicator={false}
        style={styles.flatList}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listWrapper: {
    flex: 1,
  },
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
  listContent: {
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  flatList: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  countBadge: {
    backgroundColor: `${Colors.primary}30`,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  separator: {
    height: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    opacity: 0.6,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  resetFilter: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 12,
  },
});
