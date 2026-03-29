import { Colors } from '@/constants/colors';
import { isRevenueCatEnabled } from '@/lib/revenuecat';
import { Ionicons } from '@expo/vector-icons';
import { PRO_FEATURES } from '@/constants/proFeatures';
import { PAYWALL_FEATURE_CONTEXT, type PaywallFeature } from '@shared/constants/paywallContext';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { logger } from '@shared/utils';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';

type Plan = {
  pkg: PurchasesPackage;
  label: string;
  price: string;
  subLabel: string;
  badge?: string;
};

type Props = {
  onClose: () => void;
  feature?: PaywallFeature;
};

export function PaywallScreen({ onClose, feature }: Props) {
  const revenueCatEnabled = isRevenueCatEnabled();
  const ctx = feature ? PAYWALL_FEATURE_CONTEXT[feature] : null;
  const queryClient = useQueryClient();
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useMountEffect(() => {
    if (!revenueCatEnabled) {
      setLoading(false);
      return;
    }
    Purchases.getOfferings()
      .then((offerings) => {
        const pkgs = offerings.current?.availablePackages ?? [];
        setPackages(pkgs);
        // Default to annual if available, otherwise first package
        const annualIdx = pkgs.findIndex((p) => p.product.identifier.includes('annual'));
        setSelectedIndex(annualIdx >= 0 ? annualIdx : 0);
      })
      .catch((e) => {
        logger.warn('Failed to load RevenueCat offerings', {
          errorSnapshot: e instanceof Error ? e : String(e),
        });
      })
      .finally(() => setLoading(false));
  });

  const buildPlans = (pkgs: PurchasesPackage[]): Plan[] =>
    pkgs.map((pkg) => {
      const price = pkg.product.priceString;
      const id = pkg.product.identifier;

      if (id.includes('monthly')) {
        return { pkg, label: 'Monthly', price, subLabel: 'per month', badge: undefined };
      }
      if (id.includes('annual')) {
        return { pkg, label: 'Annual', price, subLabel: 'per year', badge: 'Best value' };
      }
      return { pkg, label: 'Lifetime', price, subLabel: 'one-time', badge: 'Limited offer' };
    });

  const plans = buildPlans(packages);

  const handlePurchase = useCallback(async () => {
    if (!revenueCatEnabled) return;
    const plan = plans[selectedIndex];
    if (!plan) return;
    setPurchasing(true);
    try {
      await Purchases.purchasePackage(plan.pkg);
      // Invalidate profile cache so tier updates without waiting for stale time
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
      Alert.alert('Welcome to Pro!', 'Your subscription is now active.', [
        { text: 'Get started', onPress: onClose },
      ]);
    } catch (e: unknown) {
      const err = e as { userCancelled?: boolean; message?: string };
      if (!err.userCancelled) {
        Alert.alert('Purchase failed', err.message ?? 'Something went wrong. Please try again.');
      }
    } finally {
      setPurchasing(false);
    }
  }, [plans, selectedIndex, queryClient, onClose, revenueCatEnabled]);

  const handleRestore = useCallback(async () => {
    if (!revenueCatEnabled) return;
    setRestoring(true);
    try {
      const info = await Purchases.restorePurchases();
      if (info.entitlements.active['pro']) {
        Alert.alert('Restored!', 'Your Pro subscription has been restored.', [
          { text: 'Continue', onPress: onClose },
        ]);
      } else {
        Alert.alert('Nothing to restore', 'No active Pro subscription found for this account.');
      }
    } catch (e) {
      logger.warn('Restore purchases failed', {
        errorSnapshot: e instanceof Error ? e : String(e),
      });
      Alert.alert('Restore failed', 'Could not restore purchases. Please try again.');
    } finally {
      setRestoring(false);
    }
  }, [onClose, revenueCatEnabled]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onClose} style={styles.closeButton} hitSlop={12}>
          <Ionicons name="close" size={24} color={Colors.textSecondary} />
        </Pressable>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>PRO</Text>
        </View>
        <Text style={styles.title}>{ctx?.headline ?? 'Unlock ScopedIn Pro'}</Text>
        <Text style={styles.subtitle}>
          {ctx?.description ??
            'Deeper insights, powerful tools, and total control over your productivity.'}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.featureList}>
          {PRO_FEATURES.map((feature) => (
            <View key={feature} style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
              <Text style={styles.featureText}>{feature}</Text>
            </View>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={styles.loader} />
        ) : !revenueCatEnabled ? (
          <Text style={styles.errorText}>
            In-app purchases are off in development builds. Use a release build to subscribe, or set
            EXPO_PUBLIC_REVENUECAT_DEV_ENABLED=true to test the RevenueCat SDK locally.
          </Text>
        ) : plans.length === 0 ? (
          <Text style={styles.errorText}>
            Unable to load pricing. Please check your connection and try again.
          </Text>
        ) : (
          <View style={styles.planList}>
            {plans.map((plan, i) => {
              const selected = i === selectedIndex;
              return (
                <Pressable
                  key={plan.pkg.identifier}
                  style={[styles.planCard, selected && styles.planCardSelected]}
                  onPress={() => setSelectedIndex(i)}>
                  <View style={styles.planCardLeft}>
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      {selected && <View style={styles.radioDot} />}
                    </View>
                    <View>
                      <Text style={[styles.planLabel, selected && styles.planLabelSelected]}>
                        {plan.label}
                      </Text>
                      <Text style={styles.planSubLabel}>{plan.subLabel}</Text>
                    </View>
                  </View>
                  <View style={styles.planCardRight}>
                    {plan.badge && (
                      <View style={styles.planBadge}>
                        <Text style={styles.planBadgeText}>{plan.badge}</Text>
                      </View>
                    )}
                    <Text style={[styles.planPrice, selected && styles.planPriceSelected]}>
                      {plan.price}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          style={[
            styles.ctaButton,
            (purchasing || !revenueCatEnabled || plans.length === 0) && styles.ctaButtonDisabled,
          ]}
          onPress={handlePurchase}
          disabled={purchasing || !revenueCatEnabled || plans.length === 0}>
          {purchasing ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.ctaText}>
              {plans[selectedIndex] ? `Subscribe · ${plans[selectedIndex].price}` : 'Subscribe'}
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={handleRestore}
          disabled={restoring || !revenueCatEnabled}
          style={styles.restoreButton}>
          {restoring ? (
            <ActivityIndicator size="small" color={Colors.textMuted} />
          ) : (
            <Text style={styles.restoreText}>Restore purchases</Text>
          )}
        </Pressable>

        <Text style={styles.legalText}>
          Subscriptions renew automatically. Cancel anytime in your Google Play or App Store account
          settings. By subscribing you agree to our Terms of Service and Privacy Policy.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingTop: 20,
    paddingHorizontal: 24,
    paddingBottom: 16,
    alignItems: 'center',
  },
  closeButton: {
    alignSelf: 'flex-end',
    padding: 4,
  },
  badge: {
    backgroundColor: Colors.primary + '22',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
  },
  badgeText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  featureList: {
    gap: 10,
    marginBottom: 24,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    color: Colors.text,
    fontSize: 14,
    flex: 1,
  },
  loader: {
    marginVertical: 32,
  },
  errorText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginVertical: 24,
  },
  planList: {
    gap: 10,
    marginBottom: 20,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  planCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '12',
  },
  planCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: Colors.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  planLabel: {
    color: Colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  planLabelSelected: {
    color: Colors.text,
  },
  planSubLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 1,
  },
  planCardRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  planBadge: {
    backgroundColor: Colors.success + '22',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  planBadgeText: {
    color: Colors.success,
    fontSize: 10,
    fontWeight: '700',
  },
  planPrice: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  planPriceSelected: {
    color: Colors.text,
  },
  ctaButton: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  ctaButtonDisabled: {
    opacity: 0.5,
  },
  ctaText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  restoreButton: {
    alignItems: 'center',
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    marginBottom: 16,
  },
  restoreText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  legalText: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
});
