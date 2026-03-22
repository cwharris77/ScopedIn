import { PaywallScreen } from '@/components/PaywallScreen';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet } from 'react-native';
import { Colors } from '@/constants/colors';
import { isPaywallFeature } from '@shared/constants/paywallContext';

export default function UpgradeScreen() {
  const router = useRouter();
  const { feature: rawFeature } = useLocalSearchParams<{ feature?: string }>();
  const feature = isPaywallFeature(rawFeature) ? rawFeature : undefined;
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <PaywallScreen onClose={() => router.back()} feature={feature} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
});
