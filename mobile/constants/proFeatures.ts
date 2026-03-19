import { PRO_FEATURES_BASE } from '@shared/constants';

/** Mobile-only bullets (shown after `PRO_FEATURES_BASE`). Leave empty when mobile matches web. */
const PRO_FEATURES_MOBILE_ONLY: readonly string[] = [];

export const PRO_FEATURES: readonly string[] = [
  ...PRO_FEATURES_BASE,
  ...PRO_FEATURES_MOBILE_ONLY,
];
