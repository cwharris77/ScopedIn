/**
 * Reusable horizontal segment picker with sliding indicator animation.
 * Extracted from PriorityPicker pattern.
 */

import { Colors } from '@/constants/colors';
import { useCallback, useRef, useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, Text } from 'react-native';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentPickerProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const PADDING = 4;

export function SegmentPicker<T extends string>({
  options,
  value,
  onChange,
}: SegmentPickerProps<T>) {
  const selectedIndex = options.findIndex((o) => o.value === value);
  const slideAnim = useRef(new Animated.Value(selectedIndex >= 0 ? selectedIndex : 0)).current;
  const [containerWidth, setContainerWidth] = useState(0);

  const segmentWidth = containerWidth > 0 ? (containerWidth - PADDING * 2) / options.length : 0;

  const animateTo = useCallback(
    (index: number) => {
      Animated.spring(slideAnim, {
        toValue: index,
        useNativeDriver: false,
        tension: 68,
        friction: 10,
      }).start();
    },
    [slideAnim]
  );

  const handleSelect = useCallback(
    (v: T) => {
      onChange(v);
      animateTo(options.findIndex((o) => o.value === v));
    },
    [onChange, animateTo, options]
  );

  useMountEffect(() => {
    animateTo(selectedIndex >= 0 ? selectedIndex : 0);
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    setContainerWidth(e.nativeEvent.layout.width);
  };

  return (
    <Animated.View style={styles.container} onLayout={handleLayout}>
      {segmentWidth > 0 && (
        <Animated.View
          style={[
            styles.indicator,
            {
              width: segmentWidth,
              left: slideAnim.interpolate({
                inputRange: options.map((_, i) => i),
                outputRange: options.map((_, i) => PADDING + i * segmentWidth),
              }),
            },
          ]}
        />
      )}
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <Pressable key={opt.value} style={styles.segment} onPress={() => handleSelect(opt.value)}>
            <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 12,
    padding: PADDING,
    borderWidth: 1,
    borderColor: Colors.border,
    position: 'relative',
  },
  indicator: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    zIndex: 1,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  segmentTextActive: {
    color: Colors.white,
  },
});
