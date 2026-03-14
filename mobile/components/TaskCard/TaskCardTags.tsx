/**
 * Tag pills displayed below the title on a TaskCard
 */

import { Colors } from '@/constants/colors';
import { Tag } from '@shared/types';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface TaskCardTagsProps {
  tags: Tag[];
}

function TaskCardTagsInner({ tags }: TaskCardTagsProps) {
  if (!tags || tags.length === 0) return null;

  return (
    <View style={styles.tagRow}>
      {tags.slice(0, 3).map((tag) => (
        <View
          key={tag.id}
          style={[styles.tagBadge, { backgroundColor: `${tag.color || Colors.textMuted}20` }]}>
          <Text style={[styles.tagText, { color: tag.color || Colors.textMuted }]}>{tag.name}</Text>
        </View>
      ))}
      {tags.length > 3 && (
        <View style={styles.tagOverflow}>
          <Text style={styles.tagOverflowText}>+{tags.length - 3}</Text>
        </View>
      )}
    </View>
  );
}

export const TaskCardTags = React.memo(TaskCardTagsInner);

const styles = StyleSheet.create({
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  tagBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tagOverflow: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: `${Colors.textMuted}20`,
  },
  tagOverflowText: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.textMuted,
  },
});
