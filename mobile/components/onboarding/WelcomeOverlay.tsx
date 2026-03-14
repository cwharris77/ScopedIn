import { Colors } from '@/constants/colors';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { Pressable, StyleSheet, Text, View, Modal } from 'react-native';

export function WelcomeOverlay() {
  const { stepIndex, advance } = useOnboarding();

  if (stepIndex !== 0) return null;

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Welcome to ScopedIn</Text>
          <Text style={styles.body}>
            {"Let's get you set up. We'll walk you through creating your first task."}
          </Text>
          <Pressable onPress={advance} style={styles.cta}>
            <Text style={styles.ctaText}>{"Let's get started"}</Text>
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
