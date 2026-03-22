// web/app/(app)/upgrade/components/WebPaywall.tsx
'use client';

import { useSearchParams } from 'next/navigation';
import { useWebPaywall } from '../hooks/useWebPaywall';
import { PaywallSuccessView } from './PaywallSuccessView';
import { PaywallLifetimeView } from './PaywallLifetimeView';
import { PaywallManageView } from './PaywallManageView';
import { PaywallPurchaseView } from './PaywallPurchaseView';
import { isPaywallFeature } from '@shared/constants/paywallContext';

export function WebPaywall() {
  const searchParams = useSearchParams();
  const rawFeature = searchParams.get('feature');
  const feature = isPaywallFeature(rawFeature) ? rawFeature : undefined;

  const {
    success,
    userIsLifetime,
    userIsRecurringPro,
    managementUrl,
    expiresAt,
    packages,
    selectedPkg,
    setSelectedPkg,
    loading,
    purchasing,
    error,
    userId,
    handlePurchase,
  } = useWebPaywall();

  if (success) return <PaywallSuccessView />;
  if (userIsLifetime) return <PaywallLifetimeView />;
  if (userIsRecurringPro)
    return <PaywallManageView managementUrl={managementUrl} expiresAt={expiresAt} />;

  return (
    <PaywallPurchaseView
      packages={packages}
      selectedPkg={selectedPkg}
      onSelect={setSelectedPkg}
      onPurchase={handlePurchase}
      purchasing={purchasing}
      loading={loading}
      error={error}
      userId={userId}
      feature={feature}
    />
  );
}
