import { Colors } from '@shared/constants/colors';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  onUpdate: () => void;
}

export function ForceUpdateModal({ onUpdate }: Props) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Update Required</Text>
          <Text style={styles.body}>
            A new version of ScopedIn is available. Please update to continue.
          </Text>
          <TouchableOpacity style={styles.button} onPress={onUpdate} activeOpacity={0.8}>
            <Text style={styles.buttonText}>Update Now</Text>
          </TouchableOpacity>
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
    padding: 32,
  },
  card: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 16,
    padding: 28,
    gap: 16,
    width: '100%',
  },
  title: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  body: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  button: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  buttonText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});
