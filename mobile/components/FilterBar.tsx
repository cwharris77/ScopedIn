/**
 * FilterBar — search, sort, and filter button with popover (matches web)
 */

import { Dropdown } from '@/components/Dropdown';
import { Colors } from '@/constants/colors';
import { SORT_OPTIONS, SortOption, type TaskPriorityName } from '@/constants/tasks';
import { Project, Tag } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Popover, { PopoverPlacement } from 'react-native-popover-view';

const PRIORITY_OPTIONS: TaskPriorityName[] = ['low', 'medium', 'high'];

const PRIORITY_COLORS: Record<TaskPriorityName, string> = {
  low: Colors.lowPriority,
  medium: Colors.mediumPriority,
  high: Colors.highPriority,
};

interface FilterBarProps {
  tags: Tag[];
  selectedTagIds: Set<string>;
  selectedProjectIds: Set<string>;
  selectedPriorities: Set<TaskPriorityName>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onTagToggle: (tagId: string) => void;
  onProjectToggle: (projectId: string) => void;
  onPriorityToggle: (priority: TaskPriorityName) => void;
  onClearFilters: () => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  itemCount: number;
  projects: Project[];
  filterPopoverOpen?: boolean;
  onFilterPopoverOpenChange?: (open: boolean) => void;
}

export function FilterBar({
  tags,
  selectedTagIds,
  selectedProjectIds,
  selectedPriorities,
  searchQuery,
  onSearchChange,
  onTagToggle,
  onProjectToggle,
  onPriorityToggle,
  onClearFilters,
  sortBy,
  onSortChange,
  itemCount,
  projects,
  filterPopoverOpen,
  onFilterPopoverOpenChange,
}: FilterBarProps) {
  const { height } = useWindowDimensions();
  const [internalOpen, setInternalOpen] = React.useState(false);
  const popoverMaxHeight = height * 0.5;

  const isControlled = onFilterPopoverOpenChange != null;
  const popoverOpen = isControlled ? (filterPopoverOpen ?? false) : internalOpen;
  const setPopoverOpen = isControlled
    ? (open: boolean) => onFilterPopoverOpenChange?.(open)
    : setInternalOpen;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedProjectIds.size > 0 ||
    selectedTagIds.size > 0 ||
    selectedPriorities.size > 0;

  const activeProjects = projects.filter((p) => selectedProjectIds.has(p.id));
  const activeTags = tags.filter((t) => selectedTagIds.has(t.id));

  const handleClearAll = () => {
    onClearFilters();
    setPopoverOpen(false);
  };

  return (
    <View style={styles.container}>
      {/* Row 1: Search */}
      <View style={styles.searchRow}>
        <Ionicons
          name="search-outline"
          size={16}
          color={Colors.textMuted}
          style={styles.searchIcon}
        />
        <TextInput
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder="Search tasks…"
          placeholderTextColor={Colors.textMuted}
          accessibilityLabel="Search tasks by name or description"
          style={styles.searchInput}
        />
      </View>

      {/* Row 2: Sort + active chips + Filter button */}
      <View style={styles.toolbar}>
        <Dropdown
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={onSortChange}
          icon="swap-vertical-outline"
        />
        {hasActiveFilters && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroll}
            contentContainerStyle={styles.chipsContent}>
            {activeProjects.map((project) => {
              const color = project.color || Colors.primary;
              return (
                <Pressable
                  key={project.id}
                  style={[styles.activeChip, { backgroundColor: `${color}30` }]}
                  onPress={() => onProjectToggle(project.id)}>
                  <Text style={[styles.chipText, { color }]} numberOfLines={1}>
                    {project.name}
                  </Text>
                  <Ionicons name="close" size={12} color={color} />
                </Pressable>
              );
            })}
            {activeTags.map((tag) => {
              const color = tag.color || Colors.primary;
              return (
                <Pressable
                  key={tag.id}
                  style={[styles.activeChip, { backgroundColor: `${color}30` }]}
                  onPress={() => onTagToggle(tag.id)}>
                  <Text style={[styles.chipText, { color }]} numberOfLines={1}>
                    {tag.name}
                  </Text>
                  <Ionicons name="close" size={12} color={color} />
                </Pressable>
              );
            })}
            {Array.from(selectedPriorities).map((p) => {
              const color = PRIORITY_COLORS[p];
              return (
                <Pressable
                  key={p}
                  style={[styles.activeChip, { backgroundColor: `${color}30` }]}
                  onPress={() => onPriorityToggle(p)}>
                  <Text style={[styles.chipText, { color }]} numberOfLines={1}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </Text>
                  <Ionicons name="close" size={12} color={color} />
                </Pressable>
              );
            })}
          </ScrollView>
        )}
        {!hasActiveFilters && <View style={{ flex: 1 }} />}
        <Popover
          isVisible={popoverOpen}
          onRequestClose={() => setPopoverOpen(false)}
          from={
            <Pressable
              style={styles.filterButton}
              onPress={() => setPopoverOpen(!popoverOpen)}
              accessibilityLabel="Open filters"
              accessibilityState={{ expanded: popoverOpen }}>
              <Ionicons name="funnel-outline" size={16} color={Colors.textSecondary} />
              {hasActiveFilters && <View style={styles.badgeDot} />}
            </Pressable>
          }
          placement={PopoverPlacement.BOTTOM}
          popoverStyle={[styles.popover, { maxHeight: popoverMaxHeight }]}
          backgroundStyle={styles.popoverBackdrop}>
          <ScrollView
            style={styles.popoverScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {/* Priority */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>PRIORITY</Text>
              <View style={styles.chipGrid}>
                {PRIORITY_OPTIONS.map((p) => {
                  const isActive = selectedPriorities.has(p);
                  const color = PRIORITY_COLORS[p];
                  return (
                    <Pressable
                      key={p}
                      onPress={() => onPriorityToggle(p)}
                      style={[
                        styles.popoverChip,
                        isActive
                          ? { backgroundColor: color, borderColor: color }
                          : { borderColor: `${color}60` },
                      ]}>
                      <View style={[styles.colorDot, { backgroundColor: color }]} />
                      <Text style={[styles.popoverChipText, isActive && { color: Colors.white }]}>
                        {p.charAt(0).toUpperCase() + p.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Projects */}
            {projects.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>PROJECTS</Text>
                <View style={styles.chipGrid}>
                  {projects.map((project) => {
                    const isActive = selectedProjectIds.has(project.id);
                    const color = project.color || Colors.primary;
                    return (
                      <Pressable
                        key={project.id}
                        onPress={() => onProjectToggle(project.id)}
                        style={[
                          styles.popoverChip,
                          isActive
                            ? { backgroundColor: color, borderColor: color }
                            : { borderColor: `${color}60` },
                        ]}>
                        <View style={[styles.colorDot, { backgroundColor: color }]} />
                        <Text style={[styles.popoverChipText, isActive && { color: Colors.white }]}>
                          {project.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>TAGS</Text>
                <View style={styles.chipGrid}>
                  {tags.map((tag) => {
                    const isActive = selectedTagIds.has(tag.id);
                    const color = tag.color || Colors.primary;
                    return (
                      <Pressable
                        key={tag.id}
                        onPress={() => onTagToggle(tag.id)}
                        style={[
                          styles.popoverChip,
                          isActive
                            ? { backgroundColor: color, borderColor: color }
                            : { borderColor: `${color}60` },
                        ]}>
                        <View style={[styles.colorDot, { backgroundColor: color }]} />
                        <Text style={[styles.popoverChipText, isActive && { color: Colors.white }]}>
                          {tag.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {projects.length === 0 && tags.length === 0 && (
              <Text style={styles.emptyText}>No projects or tags yet</Text>
            )}

            {hasActiveFilters && (
              <Pressable style={styles.clearButton} onPress={handleClearAll}>
                <Ionicons name="close-circle-outline" size={16} color={Colors.danger} />
                <Text style={styles.clearButtonText}>Clear All Filters</Text>
              </Pressable>
            )}
          </ScrollView>
        </Popover>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: {
    marginLeft: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    color: Colors.text,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chipsScroll: {
    flex: 1,
  },
  chipsContent: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 2,
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    maxWidth: 120,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  filterButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  popover: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    width: 280,
  },
  popoverBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  popoverScroll: {
    maxHeight: 320,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  popoverChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
  },
  popoverChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  colorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  clearButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.danger,
  },
});

export default FilterBar;
