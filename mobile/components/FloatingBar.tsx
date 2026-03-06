/**
 * Reusable floating pill bar — shared wrapper and container for FloatingTabBar and TaskTimerFloatingBar.
 */

import { Colors } from '@/constants/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
  StyleSheet,
  View,
} from 'react-native';

export interface FloatingBarProps {
  children: React.ReactNode;
  /** Height of the pill container */
  height?: number;
  /** Max width (number or percentage string e.g. '85%') */
  maxWidth?: number | string;
  /** Border radius of the pill */
  borderRadius?: number;
  /** Horizontal padding inside the container */
  containerPaddingHorizontal?: number;
  /** Minimum bottom padding (used with safe area inset when bottomPadding not provided) */
  minBottomPadding?: number;
  /** Override bottom padding (e.g. from tab navigator insets). When set, minBottomPadding is ignored. */
  bottomPadding?: number;
  /** Extra wrapper styles (e.g. paddingHorizontal for centering) */
  wrapperStyle?: StyleProp<ViewStyle>;
}

const CONTAINER_SHADOW = '0 12px 16px rgba(0, 0, 0, 0.4)';

export function FloatingBar({
  children,
  height = 64,
  maxWidth = 400,
  borderRadius = 24,
  containerPaddingHorizontal = 20,
  minBottomPadding = 24,
  bottomPadding: bottomPaddingProp,
  wrapperStyle,
}: FloatingBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = bottomPaddingProp ?? Math.max(insets.bottom, minBottomPadding);

  const containerStyle: StyleProp<ViewStyle> = [
    styles.container,
    {
      height,
      maxWidth: maxWidth as DimensionValue,
      borderRadius,
      paddingHorizontal: containerPaddingHorizontal,
    },
  ];

  return (
    <View
      style={[styles.wrapper, { paddingBottom: bottomPadding }, wrapperStyle]}
      pointerEvents="box-none">
      <View style={containerStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    backgroundColor: 'transparent',
    paddingTop: 12,
    alignItems: 'center',
    elevation: 0,
    shadowOpacity: 0,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    boxShadow: CONTAINER_SHADOW,
  },
});
