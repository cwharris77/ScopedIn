import { Colors } from '@/constants/colors';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { ONBOARDING_STEPS } from '@/constants/onboardingSteps';
import { Pressable, StyleSheet, Text, View, Modal } from 'react-native';

const COMPLETE_STEP_INDEX = ONBOARDING_STEPS.findIndex(s => s.id === 'complete');

export function CompletionOverlay() {
  const { stepIndex, skip } = useOnboarding();

  if (stepIndex !== COMPLETE_STEP_INDEX) return null;

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.emoji}>🎉</Text>
          <Text style={styles.title}>You're all set!</Text>
          <Text style={styles.body}>
            You've completed the tour. Start logging tasks and watch your insights
            grow.
          </Text>
          {/* Use skip() not advance() — advance() is clamped at last index and won't
              set isComplete. skip() is the only path that forces completion. */}
          <Pressable onPress={skip} style={styles.cta}>
            <Text style={styles.ctaText}>Start using ScopedIn</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  card: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  emoji: { fontSize: 40 },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  cta: {
    marginTop: 8,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '600',
    fontSize: 16,
  },
});
