import { PRO_FEATURES_BASE } from '@shared/constants';

/** Web-only bullets (shown after `PRO_FEATURES_BASE`). Leave empty when web matches mobile. */
const PRO_FEATURES_WEB_ONLY: readonly string[] = [];

export const PRO_FEATURES: readonly string[] = [
  ...PRO_FEATURES_BASE,
  ...PRO_FEATURES_WEB_ONLY,
];
