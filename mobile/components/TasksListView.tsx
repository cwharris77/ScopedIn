/**
 * List view for tasks — includes FilterBar (sort + filters). Calendar view has no filters.
 */

import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import { TasksHeader } from '@/components/TasksHeader';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { SortOption, type TaskPriorityName } from '@/constants/tasks';
import type { Project, Tag, Task } from '@shared/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

const COMPLETED_TASKS_WINDOW_LABEL = '90 days';

type ListItem =
  | { type: 'task'; task: Task }
  | { type: 'section'; title: string; count: number }
  | { type: 'loadOlder' };

type GetTagsForTask = (taskId: string) => Tag[];

interface TasksListViewProps {
  activeTasks: Task[];
  completedTasks: Task[];
  allTasksCount: number;
  onLoadOlderCompleted?: () => Promise<void>;
  olderCompletedLoaded?: boolean;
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
  onLoadOlderCompleted,
  olderCompletedLoaded = false,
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
        <Text style={styles.emptyTitle}>Start with an estimate</Text>
        <Text style={styles.emptySubtitleCentered}>
          Add a task and guess how long it&apos;ll take. Log the actual time when you finish. That
          gap is where the insight comes from.
        </Text>
        <View style={styles.stepPills}>
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>Estimate</Text>
          </View>
          <Text style={styles.stepArrow}>→</Text>
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>Work</Text>
          </View>
          <Text style={styles.stepArrow}>→</Text>
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>See the gap</Text>
          </View>
        </View>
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

  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const handleLoadOlderCompleted = useCallback(async () => {
    if (!onLoadOlderCompleted) return;
    setIsLoadingOlder(true);
    await onLoadOlderCompleted();
    setIsLoadingOlder(false);
  }, [onLoadOlderCompleted]);

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) => {
      if (item.type === 'section') {
        return renderSectionHeader(item.title, item.count);
      }
      if (item.type === 'loadOlder') {
        return (
          <Pressable
            onPress={handleLoadOlderCompleted}
            disabled={isLoadingOlder}
            style={styles.loadOlderRow}>
            <Text style={styles.loadOlderText}>
              {isLoadingOlder
                ? 'Loading…'
                : `Show completed tasks older than ${COMPLETED_TASKS_WINDOW_LABEL}`}
            </Text>
          </Pressable>
        );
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
    [
      projectMap,
      getTagsForTask,
      onStart,
      onPause,
      onComplete,
      onReopen,
      onDelete,
      handleLoadOlderCompleted,
      isLoadingOlder,
    ]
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
    if (completedTasks.length > 0 || !olderCompletedLoaded) {
      items.push({ type: 'section', title: 'Completed', count: completedTasks.length });
      completedTasks.forEach((task) => items.push({ type: 'task', task }));
      if (!olderCompletedLoaded && onLoadOlderCompleted) {
        items.push({ type: 'loadOlder' });
      }
    }
    return items;
  }, [activeTasks, completedTasks, olderCompletedLoaded, onLoadOlderCompleted]);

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
      <TasksHeader
        activeView="list"
        showViewToggle={allTasksCount > 0}
        onSwitchToCalendar={() => onViewModeChange('calendar')}
      />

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
        keyExtractor={(item) => {
          if (item.type === 'section') return `section-${item.title}`;
          if (item.type === 'loadOlder') return 'load-older-completed';
          return item.task.id;
        }}
        ListHeaderComponent={listHeaderContent}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={ItemSeparator}
        removeClippedSubviews
        maxToRenderPerBatch={15}
        windowSize={7}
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
  emptySubtitleCentered: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    marginBottom: 20,
  },
  resetFilter: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 12,
  },
  loadOlderRow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  loadOlderText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  stepPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepPill: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stepPillText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  stepArrow: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
