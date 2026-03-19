// web/app/(app)/upgrade/components/PaywallPackageCard.tsx
'use client';

import type { Package } from '@revenuecat/purchases-js';

interface Props {
  pkg: Package;
  selected: boolean;
  onSelect: (pkg: Package) => void;
}

function getPackageLabel(identifier: string): {
  label: string;
  sublabel: string;
  badge: string | null;
} {
  if (identifier.includes('lifetime'))
    return { label: 'Lifetime', sublabel: 'one-time', badge: 'Limited offer' };
  if (identifier.includes('annual'))
    return { label: 'Annual', sublabel: 'per year', badge: 'Best value' };
  return { label: 'Monthly', sublabel: 'per month', badge: null };
}

export function PaywallPackageCard({ pkg, selected, onSelect }: Props) {
  const { label, sublabel, badge } = getPackageLabel(pkg.identifier);
  const price =
    pkg.webBillingProduct?.currentPrice?.formattedPrice ??
    pkg.rcBillingProduct?.currentPrice?.formattedPrice ??
    '—';

  return (
    <button
      type="button"
      onClick={() => onSelect(pkg)}
      className={`w-full flex items-center justify-between rounded-xl border px-4 py-3.5 transition ${
        selected
          ? 'border-primary bg-primary/10'
          : 'border-border bg-background-secondary hover:border-border-light'
      }`}>
      <div className="flex items-center gap-3">
        <div
          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
            selected ? 'border-primary' : 'border-text-muted'
          }`}>
          {selected && <div className="w-2 h-2 rounded-full bg-primary" />}
        </div>
        <div className="text-left">
          <p className={`text-sm font-semibold ${selected ? 'text-white' : 'text-text-secondary'}`}>
            {label}
          </p>
          <p className="text-xs text-text-muted">{sublabel}</p>
        </div>
      </div>
      <div className="text-right space-y-1">
        {badge && <span className="block text-xs font-semibold text-success">{badge}</span>}
        <span className={`text-sm font-bold ${selected ? 'text-white' : 'text-text-secondary'}`}>
          {price}
        </span>
      </div>
    </button>
  );
}
