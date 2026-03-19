// web/app/(app)/upgrade/components/WebPaywall.tsx
'use client';

import { useWebPaywall } from '../hooks/useWebPaywall';
import { PaywallSuccessView } from './PaywallSuccessView';
import { PaywallLifetimeView } from './PaywallLifetimeView';
import { PaywallManageView } from './PaywallManageView';
import { PaywallPurchaseView } from './PaywallPurchaseView';

export function WebPaywall() {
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
    />
  );
}
