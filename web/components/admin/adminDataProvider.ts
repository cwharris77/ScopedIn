import type { DataProvider } from 'ra-core';
import { fetchUtils } from 'ra-core';
import postgrestRestProvider, {
  defaultPrimaryKeys,
  defaultSchema,
  type IDataProviderConfig,
} from '@raphiniert/ra-data-postgrest';

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/api/admin`;
  }
  return '/api/admin';
}

const config: IDataProviderConfig = {
  apiUrl: getApiBase(),
  httpClient: (url, options = {}) => {
    return fetchUtils.fetchJson(url, {
      ...options,
      credentials: 'include',
    });
  },
  defaultListOp: 'eq',
  primaryKeys: defaultPrimaryKeys,
  schema: defaultSchema,
};

const baseProvider = postgrestRestProvider(config);

/** Strip empty filter values so "All" options don't send invalid queries */
function sanitizeFilter(filter: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(filter).filter(([, v]) => v !== '' && v != null));
}

export const adminDataProvider: DataProvider = {
  ...baseProvider,
  getList: (resource, params) => {
    const sanitized = { ...params, filter: sanitizeFilter(params.filter ?? {}) };
    return baseProvider.getList(resource, sanitized);
  },
};
