import { Colors } from '@/constants/colors';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface OnboardingTooltipProps {
  copy: string;
  cta: string;
  isHardGated: boolean;
  showCta?: boolean;
  top: number;
  left: number;
  width: number;
  onCta: () => void;
  onSkip: () => void;
}

export function OnboardingTooltip({
  copy,
  cta,
  isHardGated,
  showCta = true,
  top,
  left,
  width,
  onCta,
  onSkip,
}: OnboardingTooltipProps) {
  return (
    <View style={[styles.container, { top, left, width }]}>
      <Text style={styles.copy}>{copy}</Text>
      <View style={styles.actions}>
        {showCta && (
          <Pressable
            onPress={onCta}
            style={styles.ctaButton}
            accessibilityRole="button"
            accessibilityLabel={cta}>
            <Text style={styles.ctaText}>{cta}</Text>
          </Pressable>
        )}
        {!isHardGated && (
          <Pressable onPress={onSkip} hitSlop={8}>
            <Text style={styles.skipText}>Skip tour</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  copy: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  ctaButton: {
    backgroundColor: Colors.primary,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 14,
  },
  skipText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
});
