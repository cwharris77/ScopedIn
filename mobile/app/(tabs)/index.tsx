import { CalendarView } from '@/components/CalendarView';
import { CompletionNotesSheet } from '@/components/CompletionNotesSheet';
import { FilterBar } from '@/components/FilterBar';
import { TaskCard } from '@/components/TaskCard';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { SortOption, TASK_STATUS } from '@/constants/tasks';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { Project } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const { tasks, refetch, startTask, pauseTask, completeTask, deleteTask } = useTasks();
  const { projects } = useProjects();
  const { tags } = useTags();
  const { getTagsForTask } = useTaskTags();

  // Filter & Sort State
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [completingTask, setCompletingTask] = useState<{
    id: string;
    task: (typeof tasks)[0];
  } | null>(null);

  const handleTagToggle = (tagId: string) => {
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      if (next.has(tagId)) next.delete(tagId);
      else next.add(tagId);
      return next;
    });
  };

  // Process and filter tasks
  const processedTasks = useMemo(() => {
    let result = [...tasks];

    // Filter by selected project
    if (selectedProjectId) {
      result = result.filter((t) => t.project_id === selectedProjectId);
    }

    // Filter by selected tags
    if (selectedTagIds.size > 0) {
      result = result.filter((t) => {
        const taskTags = getTagsForTask(t.id);
        return taskTags.some((tag) => selectedTagIds.has(tag.id));
      });
    }

    // Sort tasks
    result.sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      if (sortBy === 'duration') {
        return (b.estimated_minutes || 0) - (a.estimated_minutes || 0);
      }
      return 0;
    });

    return result;
  }, [tasks, selectedTagIds, getTagsForTask, sortBy, selectedProjectId]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  // Separate active and completed tasks
  const activeTasks = processedTasks.filter((t) => t.status !== TASK_STATUS.COMPLETED);
  const completedTasks = processedTasks.filter((t) => t.status === TASK_STATUS.COMPLETED);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleStartTask = async (id: string) => {
    await startTask(id);
  };

  const handlePauseTask = async (id: string) => {
    await pauseTask(id);
  };

  const handleCompleteClick = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) setCompletingTask({ id, task });
  };

  const handleCompletionSubmit = async (notes: string | null) => {
    if (!completingTask) return;
    await completeTask(completingTask.id, { completion_notes: notes ?? undefined });
    setCompletingTask(null);
  };

  const handleDeleteTask = async (id: string) => {
    await deleteTask(id);
  };

  const renderSectionHeader = (title: string, count: number, isActive: boolean) => (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle]}>{title}</Text>
      <View style={[styles.countBadge]}>
        <Text style={[styles.countText]}>{count}</Text>
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}>
        <Ionicons name="time-outline" size={48} color={Colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>Your timeline is empty</Text>
      <Text style={styles.emptySubtitle}>Add a task to start tracking</Text>
    </View>
  );

  const renderFilteredEmpty = () => (
    <View style={styles.emptyState}>
      <Ionicons name="filter-outline" size={48} color={Colors.textMuted} />
      <Text style={styles.emptyTitle}>No tasks match filter</Text>
      <Pressable onPress={() => setSelectedTagIds(new Set())}>
        <Text style={styles.resetFilter}>Reset Filter</Text>
      </Pressable>
    </View>
  );

  const ListHeader = () => (
    <>
      {/* App Header */}
      <View style={styles.appHeader}>
        <View style={styles.appTitleBlock}>
          <Text style={styles.appTitle} numberOfLines={1}>
            Scoped<Text style={{ color: Colors.primary }}>In</Text>
          </Text>

          <Text style={styles.appSubtitle} numberOfLines={1}>
            MASTER YOUR ESTIMATION
          </Text>
        </View>
        {/* View Toggle: Calendar | List */}
        {tasks.length > 0 && (
          <View style={styles.viewToggle}>
            <Pressable
              onPress={() => setViewMode('calendar')}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === 'calendar' }}
              accessibilityLabel="Calendar view"
              style={[styles.viewToggleButton, viewMode === 'calendar' && styles.viewToggleActive]}>
              <Ionicons
                name="calendar-outline"
                size={22}
                color={viewMode === 'calendar' ? '#fff' : Colors.textMuted}
              />
            </Pressable>
            <Pressable
              onPress={() => setViewMode('list')}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === 'list' }}
              accessibilityLabel="List view"
              style={[styles.viewToggleButton, viewMode === 'list' && styles.viewToggleActive]}>
              <Ionicons
                name="list-outline"
                size={22}
                color={viewMode === 'list' ? '#fff' : Colors.textMuted}
              />
            </Pressable>
          </View>
        )}
      </View>

      {/* Filter Bar */}
      {tasks.length > 0 && (
        <FilterBar
          tags={tags}
          selectedTagIds={selectedTagIds}
          onTagToggle={handleTagToggle}
          onClearTagFilters={() => setSelectedTagIds(new Set())}
          sortBy={sortBy}
          onSortChange={setSortBy}
          itemCount={processedTasks.length}
          projects={projects}
          selectedProjectId={selectedProjectId}
          onProjectChange={setSelectedProjectId}
        />
      )}

      {/* Empty States */}
      {tasks.length === 0 && renderEmptyState()}
      {tasks.length > 0 && processedTasks.length === 0 && renderFilteredEmpty()}

      {/* Active Section Header */}
      {activeTasks.length > 0 && viewMode === 'list' && renderSectionHeader('Active', activeTasks.length, true)}
    </>
  );

  const ListFooter = () => (
    <>
      {/* Completed Section */}
      {completedTasks.length > 0 && (
        <>
          {renderSectionHeader('Completed', completedTasks.length, false)}
          {completedTasks.map((task, index) => (
            <React.Fragment key={task.id}>
              {index > 0 && <View style={styles.separator} />}
              <TaskCard
                task={task}
                project={task.project_id ? projectMap.get(task.project_id) : null}
                tags={getTagsForTask(task.id)}
                onStart={handleStartTask}
                onPause={handlePauseTask}
                onComplete={handleCompleteClick}
                onDelete={handleDeleteTask}
              />
            </React.Fragment>
          ))}
        </>
      )}
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {viewMode === 'calendar' && tasks.length > 0 ? (
        <>
          <View style={styles.appHeader}>
            <View style={styles.appTitleBlock}>
              <Text style={styles.appTitle} numberOfLines={1}>
                Scoped<Text style={{ color: Colors.primary }}>In</Text>
              </Text>
              <Text style={styles.appSubtitle} numberOfLines={1}>
                MASTER YOUR ESTIMATION
              </Text>
            </View>
            <View style={styles.viewToggle}>
              <Pressable
                onPress={() => setViewMode('calendar')}
                accessibilityRole="button"
                accessibilityState={{ selected: true }}
                accessibilityLabel="Calendar view"
                style={[styles.viewToggleButton, styles.viewToggleActive]}>
                <Ionicons name="calendar-outline" size={22} color="#fff" />
              </Pressable>
              <Pressable
                onPress={() => setViewMode('list')}
                accessibilityRole="button"
                accessibilityState={{ selected: false }}
                accessibilityLabel="List view"
                style={styles.viewToggleButton}>
                <Ionicons name="list-outline" size={22} color={Colors.textMuted} />
              </Pressable>
            </View>
          </View>
          <FilterBar
            tags={tags}
            selectedTagIds={selectedTagIds}
            onTagToggle={handleTagToggle}
            onClearTagFilters={() => setSelectedTagIds(new Set())}
            sortBy={sortBy}
            onSortChange={setSortBy}
            itemCount={processedTasks.length}
            projects={projects}
            selectedProjectId={selectedProjectId}
            onProjectChange={setSelectedProjectId}
          />
          <CalendarView
            tasks={processedTasks}
            projectMap={projectMap}
            getTagsForTask={getTagsForTask}
            onStartTask={handleStartTask}
            onPauseTask={handlePauseTask}
            onCompleteClick={handleCompleteClick}
            onDeleteTask={handleDeleteTask}
          />
        </>
      ) : (
        <FlatList
          data={activeTasks}
        renderItem={({ item }) => (
          <TaskCard
            task={item}
            project={item.project_id ? projectMap.get(item.project_id) : null}
            tags={getTagsForTask(item.id)}
            onStart={handleStartTask}
            onPause={handlePauseTask}
            onComplete={handleCompleteClick}
            onDelete={handleDeleteTask}
          />
        )}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={ListFooter}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        />
      )}
      {completingTask && (
        <CompletionNotesSheet
          task={completingTask.task}
          visible
          onClose={() => setCompletingTask(null)}
          onSubmit={handleCompletionSubmit}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  listContent: {
    paddingBottom: PAGE_BOTTOM_PADDING, // Space for tab bar
  },
  appHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  appTitleBlock: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -1,
  },
  appSubtitle: {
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
  viewToggleButton: {
    padding: 8,
    borderRadius: 8,
  },
  viewToggleActive: {
    backgroundColor: Colors.primary,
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
  sectionTitleMuted: {
    color: Colors.textMuted,
  },
  countBadge: {
    backgroundColor: `${Colors.primary}30`,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countBadgeMuted: {
    backgroundColor: `${Colors.textMuted}30`,
  },
  countText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  countTextMuted: {
    color: Colors.textMuted,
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
