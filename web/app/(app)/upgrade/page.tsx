import { Suspense } from 'react';
import { WebPaywall } from './components/WebPaywall';

export const metadata = { title: 'Upgrade to Pro — ScopedIn' };

export default function UpgradePage() {
  return (
    <Suspense>
      <WebPaywall />
    </Suspense>
  );
}
